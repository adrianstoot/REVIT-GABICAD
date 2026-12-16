import {compileFamily,solve} from './formulas.js'
import {referencePlanes,dimensionLocks,solveConstraints} from './constraint-solver.js'
import {get,make,add} from './model.js'

const copy=structuredClone
const validKey=/^[A-Za-z_]\w{0,62}$/
export function familyDefinition(source){
 const data=copy(source)
 if(data.k!=='compound'||typeof data.type!=='string'||!data.type.trim()||data.type.length>155||Object.keys(data.params||{}).some(k=>!validKey.test(k)))throw Error('Datos de familia inválidos.')
 const f={type:data.type.trim(),k:'compound',mat:String(data.mat||data.parts?.[0]?.[6]||'Hormigón'),category:String(data.category||'Modelos genéricos'),off:0,params:data.params,parts:data.parts}
 for(const k of ['lookupTables','typeCatalog','nested','symbolic2D','connectors','subcategories','visibility','refPlanes','constraints'])if(data[k]!=null)f[k]=data[k]
 f.refPlanes??=referencePlanes();f.constraints??=dimensionLocks()
 for(const k of ['typeCatalog','nested','connectors'])if(f[k]&&(!Array.isArray(f[k])||f[k].length>1000))throw Error('Colección de familia inválida · '+k)
 return Object.assign(f,compileFamily(f.params,f.parts,f.lookupTables,f))
}
export function flexDefinition(input){
 const f=familyDefinition(input),sets=[]
 for(const k of ['W','D','H'])for(const scale of [.75,1,1.35]){
  const original=solve(f.params,f.lookupTables)
  if(!/^\s*\d*[.,]?\d+\s*(?:mm|cm|m|ft|in)?\s*$/i.test(f.params[k])&&scale!==1)continue
  const p={...f.params}
  if(scale!==1)p[k]=String(+(original[k]*scale).toFixed(7))
  const dims=solve(p,f.lookupTables)
  const sol=solveConstraints(f.refPlanes,f.constraints,dims)
  if(!sol.converged)throw Error('No se puede flexionar '+k+' · '+sol.conflicts.join(', '))
  const out=compileFamily(p,f.parts,f.lookupTables,f)
  sets.push({parameter:k,scale,dimensions:[out.w,out.depth,out.h],solids:out.solids.length,dof:sol.dof,residual:sol.residual,connectors:out.connectors?.length||0})
 }
 return sets
}
const id={type:'integer'},type={type:'string'}
export const FAMILY_TOOLS=[
 {name:'inspect_family_and_flex',description:'Verifica cotas, sólidos y conectores de una familia paramétrica por ID, nombre de tipo o selección sin guardar cambios.',parameters:{type:'object',properties:{type,id}}},
 {name:'edit_parametric_family',description:'Crea o edita una familia. params contiene W,D,H en metros o fórmulas, parts son filas [ancho,fondo,alto,x,z,base,material,forma,visible]. Para editar un tipo existente usa edit y conserva su nombre.',parameters:{type:'object',properties:{op:{type:'string',enum:['create','edit']},type,category:type,params:{type:'object'},parts:{type:'array',items:{type:'array',items:type}},connectors:{type:'array',items:{type:'object'}},refPlanes:{type:'array',items:{type:'object'}},constraints:{type:'array',items:{type:'object'}},point:{type:'array',items:{type:'number'},minItems:2,maxItems:2}},required:['op','type','params']}}
]
export function executeFamily(name,args,ctx){
 const d=ctx.getDoc?.()||ctx.D,byType=(d.families||[]).find(e=>e.k==='compound'&&e.type===args.type)
 if(name==='inspect_family_and_flex'){
  const f=args.type?byType:get(d,args.id??(ctx.S.ids.length===1?ctx.S.ids[0]:null))
  if(f?.k!=='compound')throw Error('Selecciona una familia paramétrica o indica su tipo.')
  const sets=flexDefinition(f)
  return {ok:true,type:f.type,tests:sets,connectors:f.connectors||[],parameters:f.params,planes:f.refPlanes,instances:d.items.filter(e=>e.k==='compound'&&e.type===f.type).length}
 }
 if(ctx.questionOnly||!['create','edit'].includes(args.op))throw Error('Indica si quieres crear o editar la familia.')
 if(args.op==='create'?byType:!byType)throw Error(byType?'Ya existe ese tipo.':'No se encontró el tipo solicitado.')
 const f=familyDefinition({...byType,...args,params:{...byType?.params,...args.params},k:'compound'})
 const els=d.items.filter(e=>e.k==='compound'&&e.type===f.type)
 if(els.some(e=>e.pin))throw Error('Hay ejemplares fijados.')
 if(f.solids.some(p=>!Object.hasOwn(d.colors,p.mat)))throw Error('Utiliza los materiales de este proyecto.')
 const tests=flexDefinition(f)
 let created
 if(!ctx.transact(()=>{
  if(byType)Object.assign(byType,f)
  else d.families.push(f)
  for(const e of els){const off=e.off;Object.assign(e,copy(f),{off})}
  if(args.point)created=add(d,make('compound',ctx.S.level,{...copy(f),a:args.point}))
 },'[IA] Familia · '+f.type))throw Error('Se rechazó la familia.')
 if(created)ctx.choose([created.id],false)
 return {ok:true,type:f.type,id:created?.id,instances:els.length+Number(!!created),tests}
}
export function familyRequest(text){
 const create=text.trim().match(/^(?:crea|modela|define)\s+(?:una\s+)?familia param[eé]trica\s+["«“]([^"»”]+)["»”]\s+de\s+(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\s+(?:de|en)\s+([^,.;]+?)(?:\s+(?:en|situada en)\s+\[(-?[\d.]+)\s*,\s*(-?[\d.]+)\])?\.?$/i)
 if(create){
  const [,type,w,d,h,unit,mat,x,z]=create
  const dim=v=>String(Number(v.replace(',','.'))*({m:1,cm:.01,mm:.001})[unit.toLowerCase()])
  return {name:'edit_parametric_family',text,args:{op:'create',type,params:{W:dim(w),D:dim(d),H:dim(h)},parts:[['refRight-refLeft','D','H','refCenterLR','0','0',mat.trim()]],...(x?{point:[+x,+z]}:{})}}
 }
 const edit=text.trim().match(/^(?:edita|cambia|ajusta)\s+(?:el |la )?(ancho|anchura|altura|fondo|profundidad)\s+de\s+(?:la )?familia\s+(?:param[eé]trica\s+)?["«“]([^"»”]+)["»”]\s+a\s+(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\.?$/i)
 if(edit){
  const key=/^an/i.test(edit[1])?'W':/^al/i.test(edit[1])?'H':'D'
  return {name:'edit_parametric_family',text,args:{op:'edit',type:edit[2],params:{[key]:edit[3].replace(',','.')+' '+edit[4].toLowerCase()}}}
 }
 if(/^(?:inspecciona|verifica|comprueba|flexiona|prueba)\b.*(?:flexi[oó]n|flexiona|familia param[eé]trica|candados de la familia)/i.test(text)){
  const type=text.match(/["«“]([^"»”]+)["»”]/)?.[1],id=text.match(/#(\d+)/)?.[1]
  return {name:'inspect_family_and_flex',args:type?{type}:id?{id:+id}:{},text}
 }
}
