import {domain} from './services.js'
import {papers,port,sheetKeys,newLayout,titleOf,normalizeSheets} from './sheet-data.js'
import {issuedPlan,planExtent,paperTable} from './paper-marks.js'
import {drawingProjection} from './paper-projection.js'
import {buildBatchSheetSetPDF14} from './docs-executive.js'

export const setTool={name:'issue_drawing_set',
 description:'Genera un juego completo del modelo abierto con plantas acotadas, alzados, secciones, detalles de encuentros y tablas paginadas. Conserva los planos anteriores. PDF opcional.',
 parameters:{type:'object',properties:{paper:{type:'string',enum:Object.keys(papers)},planScale:{type:'integer'},sectionScale:{type:'integer'},detailScale:{type:'integer'},exportPdf:{type:'boolean'}}}}
export function setRequest(text){
 const t=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
 if(!/^(?:por favor,?\s*)?(?:haz|genera|prepara|crea|organiza|compone|monta|emite|saca|exporta|quiero)(?:me)?\b/.test(t)||!/\bplanos\b/.test(t)||!/(?:juego|todos|ejecutiv|serie de|conjunto|planos completos|secciones.*detalles|detalles.*secciones)/.test(t))return
 if(/(?:obra nueva|nuevo proyecto|desde cero|mep y presupuesto)/.test(t))return
 if(/\bsin (?:las? |los? )?(?:planos|secciones|detalles|alzados|tablas)/.test(t))return {error:'El juego automático incluye plantas, alzados, secciones, detalles y tablas. Para una selección parcial indica el plano concreto.'}
 const args={paper:t.match(/\ba[0-4]\b/)?.[0].toUpperCase()||'A2',exportPdf:/\bpdf\b/.test(t)&&!/\bsin (?:exportar |generar )?(?:el )?pdf\b/.test(t)}
 for(const [k,re] of [['planScale',/plantas?(?: a| en)?(?: escala)?\s*1\s*:\s*(\d+)/],['sectionScale',/seccion(?:es)?(?: a| en)?(?: escala)?\s*1\s*:\s*(\d+)/],['detailScale',/detalles?(?: a| en)?(?: escala)?\s*1\s*:\s*(\d+)/]]){
  const n=t.match(re)
  if(n)args[k]=Number(n[1])
 }
 return {name:setTool.name,args,text}
}

// All view and sheet IDs are allocated in an isolated draft. A scale, renderer or
// permission failure leaves the user's file unchanged, including the undo stack.
export function generateSet(source,args={},phase){
 const paper=args.paper||'A2'
 if(!Object.hasOwn(papers,paper))throw Error('Formato de papel desconocido.')
 const [W,H]=papers[paper],pw=W-44,ph=H-86
 const d={...source,views:{...source.views}}
 const nums=new Set(sheetKeys(d).map(k=>d.views[k].layout.number.toUpperCase()))
 const issue={phase:phase||d.phases?.at(-1)||'Nueva construcción',phaseFilter:'Mostrar completado'}
 const sheets=[],views={},scales=[],areas=[],warnings=[]
 const key=()=>{let id;do{id='v'+(++d.seq)}while(d.views[id]);return id}
 const add=r=>{const id=key();views[id]=d.views[id]=r;return id}
 const sheet=(series,title)=>{
  let n=series
  while(nums.has('A'+n))n++
  const l=newLayout('A'+n,title.slice(0,97));nums.add(l.number)
  Object.assign(l,{paper,author:d.info?.autor||'',date:new Date().toISOString().slice(0,10)})
  const id=add({base:'sheet',name:titleOf(l),layout:l})
  sheets.push(id)
  return l
 }
 // Leave 12 mm below each rectangle for its view title and scale.
 const place=(l,v,i,cols,rows,requested,options=[20,25,50,75,100,125,150,200,250,500,1000,2000,5000])=>{
  const sw=pw/cols,sh=ph/rows,slot={w:sw-10,h:sh-20}
  let size,den
  if(requested!=null&&(!Number.isInteger(requested)||requested<1||requested>10000))throw Error('Escala no válida.')
  const r=d.views[v],table=r.base==='schedule'
  const proj=!table&&!/^p\d+$/.test(r.base)&&drawingProjection(d,v)
  if(proj&&!proj.slice.visibleEdges.length&&!proj.slice.cutSolids.length)throw Error('La vista '+r.name+' no tiene geometría visible.')
  for(const n of requested?[requested]:options){
   size=table?paperTable(d,v):proj?{w:proj.width*1000/n+12,h:proj.height*1000/n+12}:issuedPlan(d,v,n)
   if(size.w<=slot.w&&size.h<=slot.h){den=n;break}
  }
  if(!den)throw Error(r.name+' no cabe en '+paper+(requested?' a 1 : '+requested:'')+'. Elige un formato mayor o una escala menor.')
  if(!table){r.scale='1 : '+den;scales.push([v,den])}
  const x=22+sw*(i%cols+.5),y=18+sh*(Math.floor(i/cols)+.5)-6
  const p={...port(v,x,y,i+1),slot,title:r.name}
  l.ports.push(p)
  areas.push({sheet:l.number,view:v,x:x-size.w/2,y:y-size.h/2,w:size.w,h:size.h+12})
 }
 const levels=d.levels.map((_,i)=>({i,ext:planExtent(d,i,issue)})).filter(l=>l.ext)
 if(!levels.length)throw Error('El proyecto no tiene plantas con geometría documentable en la fase elegida.')
 for(const {i} of levels){
  const name='Planta · '+d.levels[i].name
  const v=add({name,base:'p'+i,issue})
  place(sheet(101,name),v,0,1,1,args.planScale)
 }
 const main=levels.slice().sort((a,b)=>b.ext.width*b.ext.height-a.ext.width*a.ext.height)[0].ext
 const {cx,cz,width,height}=main
 const cats=['tree','plant','site','pool','loads','boundary']
 const projections=[['north','Norte'],['south','Sur'],['east','Este'],['west','Oeste']]
 for(let i=0;i<4;i+=2){
  const l=sheet(201,'Alzados · '+projections[i][1]+' y '+projections[i+1][1])
  for(let j=0;j<2;j++){
   const [base,title]=projections[i+j]
   place(l,add({name:'Alzado '+title,base,issue,cats}),j,1,2,null,[50,75,100,125,150,200,250,500,1000,2000,5000])
  }
 }
 const middle=main.items.find(e=>e.k==='stairs')
 const [x,z]=middle?.b?middle.a.map((v,i)=>(v+middle.b[i])/2):[cx,cz]
 const reach=Math.hypot(width,height)+2
 const cuts=[[[cx-reach,z],[cx+reach,z]],[[x,cz-reach],[x,cz+reach]]]
 const l=sheet(301,'Secciones · A y B')
 cuts.forEach(([cutA,cutB],i)=>{
  const v=add({base:'section',name:'Sección '+(i?'B–B':'A–A'),cutA,cutB,farClip:reach,issue,cats})
  place(l,v,i,1,2,args.sectionScale)
  for(const [k] of scales)if(/^p\d+$/.test(d.views[k].base))(d.views[k].sectionRefs??=[]).push(v)
 })
 const unique=new Map()
 for(const k of ['door','window','wall'])for(const {ext} of levels)for(const e of ext.items.filter(e=>e.k===k)){
  const identity=[e.k,e.type,e.w,e.mat].join('|')
  if(!unique.has(identity))unique.set(identity,e)
 }
 const selected=[...unique.values()]
 if(!selected.length)warnings.push('No había muros ni carpinterías para los detalles de encuentro.')
 const details=selected.map(e=>{
  const name=({wall:'Arranque de muro',door:'Puerta',window:'Ventana'})[e.k]+' · #'+e.id
  return add({base:'p'+e.l,name,issue:{...issue,focus:e.id}})
 })
 const spare=[]
 for(const v of details){
  if(args.detailScale&&issuedPlan(d,v,args.detailScale).w>pw/2-10)place(sheet(501,'Detalle de encuentro'),v,0,1,1,args.detailScale)
  else spare.push(v)
 }
 for(let i=0;i<spare.length;i+=2){
  const layout=sheet(501,'Detalles de encuentro')
  spare.slice(i,i+2).forEach((v,j)=>place(layout,v,j,Math.min(2,spare.length-i),1,args.detailScale,[5,10,15,20,25,50,75,100,150,200,500]))
 }
 let services=0
 for(const {i,ext} of levels){
  if(!ext.items.some(e=>domain(e.k)||e.k==='riser'))continue
  const name='Instalaciones · '+d.levels[i].name
  const view=add({base:'p'+i,name,issue:{...issue,services:true}})
  place(sheet(551,name),view,0,1,1,args.planScale)
  services++
 }
 const table={name:'Relación de tipos',base:'schedule',issue,schedule:{keys:['category','type','material','count','length','area','volume'],itemize:false,sort:'category',sort2:'type',totals:true,striped:true}}
 let v=add(table)
 const count=paperTable(d,v).count,limit=Math.floor((ph-20)/6.2)-2
 const capacity=Math.max(1,Math.ceil(count/Math.ceil(Math.max(1,count)/limit)))
 for(let start=0;start<Math.max(1,count);start+=capacity){
  const name='Relación de tipos · '+(1+Math.floor(start/capacity))+' / '+Math.max(1,Math.ceil(count/limit))
  const next={...table,name,paperRows:{start,end:Math.min(count,start+capacity),length:count}}
  if(!start)views[v]=d.views[v]=next
  else v=add(next)
  place(sheet(601,name),v,0,1,1)
 }
 normalizeSheets({...d,views:structuredClone(d.views)})
 const out=args.exportPdf?buildBatchSheetSetPDF14(d,sheets):null
 return {seq:d.seq,sheets,views,scales,areas,warnings,services,plans:levels.length,details:selected.length,rows:count,pdf:out?.pdf}
}

async function draft(d,args,phase){
 const source=globalThis.document?.getElementById('projectionWorker')
 if(!source)return generateSet(d,args,phase)
 const url=URL.createObjectURL(new Blob([source.textContent],{type:'text/javascript'}))
 const worker=new Worker(url,{name:'GABI · Juego de planos'})
 try{return await new Promise((resolve,reject)=>{
  worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.result)
  worker.onerror=e=>reject(Error(e.message))
  worker.postMessage({doc:{...d,assistantLog:[],renders:[]},args,phase,command:'issue'})
 })}finally{worker.terminate();URL.revokeObjectURL(url)}
}
export async function issueDrawings(d,args,ctx){
 if(args.exportPdf&&!ctx.saveBlob)throw Error('La exportación a PDF requiere un proyecto abierto.')
 const snapshot=JSON.stringify(d),phase=ctx.S.phase
 const result=await draft(d,args,phase)
 if((ctx.getDoc?.()||ctx.D)!==d||JSON.stringify(d)!==snapshot||ctx.S.phase!==phase)throw Error('El proyecto cambió durante la composición. Vuelve a generar el juego.')
 const {sheets,views,seq,scales,areas,warnings,services,plans,details,rows,pdf}=result
 if(!ctx.transact(()=>{d.seq=seq;Object.assign(d.views,views)},'Crear juego de planos'))throw Error('No se pudo guardar el juego de planos.')
 ctx.switchView?.(sheets[0])
 if(pdf)ctx.saveBlob(pdf,d.name+'-'+views[sheets[0]].layout.number+'-Ejecutivo.pdf','application/pdf')
 return {ok:true,sheets,plans,services,details,rows,warnings,scales,areas,exported:!!pdf,
 summary:sheets.length+' planos en '+(args.paper||'A2')+' · '+plans+' plantas, 4 alzados, 2 secciones, '+details+' detalles, '+services+' de instalaciones y '+rows+' filas de tabla.'+(pdf?' PDF vectorial generado.':'')+' '+warnings.join(' ')}
}
