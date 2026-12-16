import {axisModel,axisPayload,stationCSV,stationList} from './civil-axis.js'
import {processBIM} from './delivery.js'
const triple={type:'array',minItems:3,maxItems:3,items:{type:'number'}}
export const axisTools=[
 {name:'create_civil_alignment',description:'Crea un eje de obra civil con origen [E,N,Z] m, PK inicial m y ángulo en grados desde el Este. Planta [[longitud,radio inicial,radio final]] en m. Perfil [[longitud,pendiente inicial,pendiente final]] con pendientes en %.',
 parameters:{type:'object',properties:{name:{type:'string'},station:{type:'number'},origin:triple,heading:{type:'number'},horizontal:{type:'array',items:triple},vertical:{type:'array',items:triple}},required:['name','origin','horizontal','vertical','heading','station']}},
 {name:'inspect_civil_alignment',description:'Lee las coordenadas del PK solicitado en metros, o exporta el eje civil activo a CSV o IFC 4.3.',parameters:{type:'object',properties:{name:{type:'string'},pk:{type:'number'},format:{type:'string',enum:['consulta','csv','ifc']},step:{type:'number'}}}}
]
export function axisIntent(text){
 const t=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 if(!/\b(?:alineacion civil|eje civil|trazado civil|alineamiento|eje vial)\b/.test(t))return
 const name=text.match(/["«“]([^"»”]+)["»”]/)?.[1]
 const pk=t.match(/\bpk(?: inicial)?\s*(-?\d+(?:[.,]\d+)?)(?:\s*\+\s*(\d+(?:[.,]\d+)?))?/)
 const number=s=>Number(s?.replace(',','.'))
 const station=pk&&(pk[2]?number(pk[1])*1000+(pk[1].startsWith('-')?-1:1)*number(pk[2]):number(pk[1]))
 if(/^(?:consulta|muestra|dime|exporta|descarga|calcula|inspecciona|replantea|dame)\b/.test(t)){
  const step=t.match(/cada\s+(\d+(?:[.,]\d+)?)\s*m\b/)
  return {name:'inspect_civil_alignment',args:{name,pk:station,format:/^(exporta|descarga)/.test(t)&&/\bifc/.test(t)?'ifc':/^(exporta|descarga)/.test(t)&&/\bcsv/.test(t)?'csv':'consulta',step:step?number(step[1]):10},text}
 }
 if(!/^(?:crea|genera|traza|define|dibuja)\b/.test(t))return
 const heading=t.match(/(?:angulo|rumbo|giro)\s*(-?\d+(?:[.,]\d+)?)/)
 const origin=t.match(/origen\s*(\[[^\]]+\])/),sets=[...t.matchAll(/\[\s*\[[\s\d.,\[\]-]+?\]\s*\]/g)]
 if(!heading||!pk||!origin||sets.length!==2)return {error:'Indica origen [Este,Norte,Z], ángulo desde el Este, PK inicial en metros, planta [[longitud,Ri,Rf]] y perfil [[longitud,pendiente inicial %,pendiente final %]].'}
 try{
  return {text,name:'create_civil_alignment',args:{name:name||'Eje civil',heading:number(heading[1]),station,origin:JSON.parse(origin[1]),horizontal:JSON.parse(sets[0][0]),vertical:JSON.parse(sets[1][0])}}
 }catch{return {error:'Revisa las matrices. Usa el punto decimal y separa los números con comas.'}}
}
export async function executeAxis(d,name,args,ctx){
 const create=name===axisTools[0].name,existing=d.axes||[]
 const found=args.name?existing.find(e=>e.name.toLowerCase()===args.name.toLowerCase()):existing[0]
 if(!create&&!found?.horizontal)throw Error('Selecciona un eje civil con perfil longitudinal.')
 if(create&&found)throw Error('Ya existe un eje con ese nombre. Usa otro nombre para conservarlo.')
 if(create&&(!Number.isFinite(args.heading)||!Number.isFinite(args.station)))throw Error('Falta el ángulo o el PK de inicio.')
 const line=create?Object.fromEntries(['name','heading','station','origin','horizontal','vertical'].map(k=>[k,structuredClone(args[k])])):found
 const {at,length,plan}=axisModel(line),p=at(args.pk==null?length:args.pk-line.station)
 if(create&&!ctx.transact(()=>{d.axes=[line,...existing]},'Crear eje civil'))throw Error('No se pudo guardar el trazado.')
 if(!create&&args.format&&args.format!=='consulta'){
  if(!ctx.saveBlob)throw Error('Exporta desde el proyecto abierto.')
  if(args.format==='csv')ctx.saveBlob('\uFEFF'+stationCSV(stationList(line,args.step)),line.name+'-PK.csv','text/csv')
  else if(args.format==='ifc'){
   const r=await processBIM({op:'alignment',ifc:ctx.exportProject(d,ctx.S,ctx.world),lines:[axisPayload(line)]})
   ctx.saveBlob(r.ifc,line.name+'.ifc','application/x-step')
  }else throw Error('Formato no reconocido.')
 }
 const spirals=plan.filter(e=>e.type==='CLOTHOID').length
 return {ok:true,length,spirals,point:p,summary:line.name+' · '+length.toFixed(3)+' m · '+spirals+' clotoides. PK '+p.station+' · E '+p.x.toFixed(3)+' · N '+p.y.toFixed(3)+' · Z '+p.z.toFixed(3)+' m · pendiente '+p.slope.toFixed(3)+' %.'+(create?' Abre Complementos → Eje IFC para revisar la planta y la rasante.':'')+(!create&&['csv','ifc'].includes(args.format)?' Exportado a '+args.format.toUpperCase()+'.':'')}
}

