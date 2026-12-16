import {writeParts} from './bc3-bank.js'
import {kinds,len,annotation} from './model.js'
import {netArea,layered} from './layers.js'
import {reinforcement} from './reinforcement.js'
import {connections,domain,pipeDrop} from './services.js'
import {sheetKeys} from './sheet-data.js'
import {checkSlopedPipeManning,analyzeThreePhasePanel} from './engineering-real.js'
export const idIFC=(d,e)=>e.globalId||'0'+d.ifcKey.slice(0,12)+e.id.toString(32).padStart(9,'0')
export const number=(x,n=4)=>Number(Number(x).toFixed(n))
export function inventory(d){
 const groups=new Map()
 for(const e of d.items){
  if(e.k==='ifcRef'||annotation(e.k)||['cloud','opening','shaft','placeholder','pipePlace'].includes(e.k))continue
  const items=[['ud',1,e.type]]
  if(layered(e.k))items[0]=['m2',netArea(d,e),e.type]
  else if(['beam','column','brace','footing','basewall'].includes(e.k))items[0]=['m3',e.h*e.w*(e.b?len(e):e.depth||e.w),e.type]
  else if(e.b&&kinds[e.k][2]==='line')items[0]=['m',Math.hypot(len(e),pipeDrop(e)),e.type]
  if(e.bars)items.push(['kg',reinforcement(d,e).mass,'Armadura Ø '+e.bars.diameter+' mm'])
  for(const [unit,amount,title] of items){
   if(!Number.isFinite(amount)||amount<0)throw Error('Medición no válida para #'+e.id)
   const cat=unit==='kg'?'Armaduras':kinds[e.k][0]
   const key=JSON.stringify([cat,title,unit])
   if(!groups.has(key))groups.set(key,{key,cat,title,unit,price:d.prices?.[key]??0,source:d.priceSources?.[key],qty:0,lines:[]})
   const g=groups.get(key)
   const qty=number(amount,4)
   g.lines.push({id:e.id,level:d.levels[e.l].name,qty})
   g.qty=number(g.qty+qty,4)
  }
 }
 return [...groups.values()].sort((a,b)=>a.key.localeCompare(b.key,'es'))
}
const plain=t=>String(t??'').replace(/[|~\\\r\n\u0000-\u001f]/g,' ').replace(/[^\x20-\xff]/g,'-').trim().slice(0,64)
export function bc3(d,list=inventory(d)){
 if(!list.length)throw Error('No hay mediciones locales.')
 const date=new Date().toISOString().slice(2,10).split('-').reverse().join('')
 const rows=[`~V|GABI|FIEBDC-3/2020\\${date}|GABI Web|${plain(d.name)}\\Presupuesto|ANSI||1|`,'~K|4\\4\\4\\4\\2\\2\\2\\4\\EUR|0\\0\\0\\0\\0|']
 let codeSeq=0
 const componentCode=()=>'B'+String(++codeSeq).padStart(6,'0')
 const chapters=[...new Set(list.map(r=>r.cat))]
 const amount=g=>number(g.qty*g.price,2)
 const total=gs=>gs.reduce((a,g)=>a+amount(g),0).toFixed(2)
 const code=i=>'C'+String(i+1).padStart(2,'0')+'#'
 rows.push(`~C|GABI##||${plain(d.name)}|${total(list)}|${date}|0|`,`~D|GABI##|${chapters.map((c,i)=>code(i)+'\\1\\1\\').join('')}|`)
 chapters.forEach((c,i)=>{
  const gs=list.filter(r=>r.cat===c),id=j=>code(i).slice(0,-1)+'.'+String(j+1).padStart(3,'0')
  rows.push(`~C|${code(i)}||${plain(c)}|${total(gs)}|${date}|0|`,`~D|${code(i)}|${gs.map((r,j)=>id(j)+'\\1\\'+r.qty+'\\').join('')}|`)
  gs.forEach((r,j)=>{
   const detail=r.lines.map(l=>`\\${plain(l.level)} #${l.id}\\${l.qty}\\\\\\\\`).join('')
   rows.push(`~C|${id(j)}|${r.unit}|${plain(r.title)}|${Number(r.price).toFixed(2)}|${date}|0|`,
    `~M|${code(i)}\\${id(j)}|${i+1}\\${j+1}\\|${r.qty}|${detail}|`)
   if(r.source?.parts?.length){
    rows.push('~T|'+id(j)+'|'+plain(r.source.code)+' · '+plain(r.source.title)+'|')
    writeParts(r.source,id(j),date,plain,componentCode,rows)
   }
  })
 })
 return Uint8Array.from((rows.join('\r\n')+'\r\n').split(''),c=>c.charCodeAt(0))
}
export async function processBIM(payload){
 if(!['http:','https:'].includes(location.protocol))throw Error('Abre GABI en http://127.0.0.1:48727/ para utilizar el procesador local.')
 const response=await fetch('/api/bim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
 if(!response.headers.get('Content-Type')?.includes('json'))throw Error('El procesador BIM no está disponible en este servidor.')
 const result=await response.json()
 if(!result.ok)throw Error(result.error||'Error en el procesador BIM.')
 return result
}
export function attachIds(d,report){
 const byId=new Map(d.items.map(e=>[idIFC(d,e),e]))
 const list=[]
 for(const spec of report.specifications){
  for(const item of spec.failures){
   const el=byId.get(item.guid)
   const editable=el&&el.k!=='ifcRef'&&!el.pin&&item.expected!=null&&item.pset&&!/^GABI(?:$|_)/i.test(item.pset)&&!/^Qto_/i.test(item.pset)&&!d.ifcMapping?.some(p=>p.pset===item.pset)
   list.push({...item,id:el?.id,spec:spec.name,editable:!!editable})
  }
 }
 return list
}
export function fixIDS(d,list){
 const applied=new Map()
 for(const f of list){
  const e=d.items.find(e=>e.id===f.id)
  if(!f.editable||!e||e.pin||idIFC(d,e)!==f.guid||e.k==='ifcRef'||typeof f.expected!=='string')throw Error('La incidencia no se puede reparar en este proyecto.')
  const name=[e.id,f.pset,f.key].join('|')
  if(applied.has(name)&&applied.get(name)!==f.expected)throw Error('Dos reglas IDS exigen valores distintos.')
  applied.set(name,f.expected)
  e.ifcOverrides??=[]
  const field={set:f.pset,key:f.key,value:f.expected,type:f.dataType||'IFCLABEL'}
  const idx=e.ifcOverrides.findIndex(a=>a.key===field.key&&a.set===field.set)
  if(idx<0)e.ifcOverrides.push(field);else e.ifcOverrides[idx]=field
 }
 return applied.size
}
export function projectData(d,e){
 const coords=d.coords||{},ang=(coords.trueNorth||0)*Math.PI/180
 const [x,z]=e.a
 return {id:e.id,guid:idIFC(d,e),type:e.type,category:e.k,level:d.levels[e.l].name,classes:e.classification||{},location:{epsg:coords.epsg,east:number((coords.e||0)+x*Math.cos(ang)+z*Math.sin(ang)),north:number((coords.n||0)+x*Math.sin(ang)-z*Math.cos(ang)),z:number((coords.elev||0)+d.levels[e.l].y+e.off)},
 parameters:(d.parameters||[]).filter(p=>p.categories.includes(e.k)).map(p=>({name:p.name,scope:p.shared?'Tipo':'Ejemplar',guid:p.guid||d.sharedParams?.find(t=>t.name===p.name)?.guid,value:e.values?.[p.id]})),formulas:e.params||{},ifc:[...(e.ifcData||[]),...(e.ifcOverrides||[])]}
}
const specs=[
 ['list_levels','Niveles y cotas del proyecto',d=>d.levels],
 ['list_sheets','Planos y ventanas gráficas',d=>sheetKeys(d).map(k=>d.views[k].layout)],
 ['list_project_parameters','Definiciones de parámetros y GUID',d=>({definitions:d.parameters,shared:d.sharedParams||[]})],
 ['list_families','Familias del proyecto',d=>d.families.map(f=>({type:f.type,k:f.k,params:f.params}))],
 ['list_classifications','Códigos de clasificación por elemento',d=>d.items.filter(e=>e.classification||e.keynoteCode).map(e=>({id:e.id,classification:e.classification,keynote:e.keynoteCode}))],
 ['list_ifc_links','Vínculos y datos de origen',d=>(d.links||[]).map(l=>({name:l.name,count:l.ids?.length,schema:l.schema,offset:l.offset}))],
 ['list_issues','Incidencias de coordinación',d=>d.issues||[]],
 ['list_materials','Materiales y uso en el proyecto',d=>Object.entries(d.colors).map(([name,color])=>({name,color,count:d.items.filter(e=>e.mat===name).length}))],
 ['report_cost','Mediciones y presupuesto en euros',d=>inventory(d).map(({title,unit,qty,price})=>({title,unit,qty,price,cost:number(qty*price,2)}))],
 ['report_mep_networks','Redes MEP del proyecto',d=>connections(d).nets.map(({ids,...v})=>({...v,count:ids.length}))],
 ['find_open_ports','Extremos MEP sin conectar',d=>connections(d).unconnected],
 ['audit_duplicate_marks','Marcas repetidas por categoría',d=>{
  const all=new Map()
  for(const e of d.items)if(e.mark){const k=e.k+' '+e.mark;if(!all.has(k))all.set(k,[]);all.get(k).push(e.id)}
  return [...all.entries()].filter(x=>x[1].length>1)
 }],
 ['audit_duplicate_guids','Identificadores IFC repetidos',d=>{const seen=new Set();return d.items.filter(e=>{const g=idIFC(d,e);if(seen.has(g))return true;seen.add(g)}).map(e=>e.id)}],
 ['audit_host_links','Huecos sin anfitrión válido',d=>{const hosts=new Set(d.items.filter(e=>e.k==='wall').map(e=>e.id));return d.items.filter(e=>['door','window','opening'].includes(e.k)&&!hosts.has(e.host)).map(e=>e.id)}],
 ['get_project_coordinates','Sistema de referencia y origen del proyecto',d=>d.coords||{shared:false}],
 ['get_delivery_metadata','Metadatos, coordenadas y parámetros de un ejemplar',(d,e)=>projectData(d,e),true],
 ['get_hosted_elements','Puertas, ventanas y otros hijos de un elemento',(d,e)=>d.items.filter(a=>a.host===e.id).map(a=>a.id),true],
 ['get_electrical_panel','Balance de un cuadro trifásico',(d,e)=>{if(e.k!=='panel')throw Error('Se requiere un cuadro');return analyzeThreePhasePanel(d,e.id)},true],
 ['report_rebar','Masa y longitud del armado de un anfitrión',(d,e)=>{if(!e.bars)throw Error('Sin armadura');const {mass,total,count}=reinforcement(d,e);return {mass,total,count}},true],
 ['report_pipe_slope','Pendiente y comprobación Manning de saneamiento (opcional: id de tubería; si se omite analiza todas las tuberías del proyecto)',(d,e)=>{
  if(e){if(e.k!=='pipe')throw Error('Se requiere una tubería');return checkSlopedPipeManning(e)}
  const pipes=d.items.filter(x=>x.k==='pipe'&&x.b)
  if(!pipes.length)return {count:0,pipes:[]}
  return pipes.map(p=>({id:p.id,type:p.type,system:p.system||'',...checkSlopedPipeManning(p)}))
 },false,true],
 ['report_ids','Resultados de la última auditoría IDS',(d,e,ctx)=>{const a=ctx.audit?.();if(!a)throw Error('Sin auditoría IDS vigente.');return a.map(f=>({id:f.id,key:f.key,reason:f.reason,editable:f.editable}))}],
 ['export_bc3','Descargar mediciones FIEBDC-3 en BC3',(d,e,ctx)=>{if(!ctx.saveBlob)throw Error('No se puede descargar');ctx.saveBlob(bc3(d),d.name+'.bc3');return {file:d.name+'.bc3'}}]
]
export const DELIVERY_TOOLS=specs.map(([name,description,,one,optId])=>({name,description,parameters:{type:'object',properties:(one||optId)?{id:{type:'integer'}}:{},required:one?['id']:[]}}))
export function runDeliveryTool(name,args,ctx){
 const spec=specs.find(r=>r[0]===name)
 if(!spec)return null
 const d=ctx.getDoc?.()||ctx.D,hasId=args&&args.id!=null&&args.id!==''
 const el=(spec[3]||spec[4])&&hasId?d.items.find(e=>e.id===Number(args.id)):null
 if(spec[3]&&!el)throw Error('ID de elemento no encontrado')
 if(spec[4]&&hasId&&!el)throw Error('ID de elemento no encontrado')
 const result=spec[2](d,el,ctx)
 return Array.isArray(result)?{ok:true,count:result.length,rows:result.slice(0,75)}:{ok:true,result}
}
