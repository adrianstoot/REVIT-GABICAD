// Vision pipeline. The only geometric input at the boundary is a raster data URL.
// OCR uses the local model. Geometry is vectorised separately in pixel space.
import {add,make,validate,blank} from './model.js'
import {connections,pipeDrop} from './services.js'
import {bc3} from './delivery.js'
import {deliveryBook} from './metadata-engine.js'
import {computeCypeBudget} from './ai-pro-skills.js'
import {syncProjectLinks,bindProject} from './ai-project.js'
import {inferDrawing} from './ai-neural.js'
import {installationsDrawing} from './ai-tracing.js'
import {createDrawingSet} from './drawing-set.js'

const normal=str=>str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export function drawingKind(prompt){
 const s=normal(prompt)
 if(/\b(?:como|explica|no hagas|solo consulta)\b/.test(s)||!/(?:recrea|modela|reconstruye|dibuja|reproduce|levanta|traza|abre|corta|crea|convierte|ejecuta|genera|hazme|haz el|pasalo|digitaliza)/.test(s))return null
 if(/plano de instalaciones|plano.*redes de color|instalaciones.*adjunt/.test(s))return 'instalaciones'
 if(/hueco|abertura|vano/.test(s)&&/curv|arco/.test(s))return 'hueco'
 if(!/croquis|plano|planta|imagen|lamina|dibujo|adjunt|todo|proyecto|bim|digitaliza|levantalo|recrealo|modelalo|pasalo/.test(s))return null
 if(/secciones|detalles constructivos|juego de planos/.test(s))return 'planos'
 if(/tuberia|saneamiento|colector/.test(s))return 'red'
 if(/pilares|estructura porticada|reticula/.test(s))return 'estructura'
 if(/deposito|balsa|decantador/.test(s))return 'deposito'
 if(/presupuesto|bc3/.test(s))return 'presupuesto'
 if(/parametros|metadatos|excel/.test(s))return 'datos'
 if(/plantas superpuestas|varias plantas|multiplanta|todas las plantas/.test(s))return 'plantas'
 return 'planta'
}
export const readDrawingTool={name:'read_dimensioned_drawing',description:'Lee las cotas visibles de un único plano raster mediante visión local. Separar lectura y aplicación.',parameters:{type:'object',properties:{}}}
const round=x=>+x.toFixed(4)
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function keys(kind){
 if(kind==='instalaciones')return ['ancho','fondo','escala','local']
 if(kind==='hueco')return ['ancho','alto','antepecho','centro']
 if(kind==='red')return ['ancho','fondo','diametro','pendiente']
 const f=['ancho','fondo','altura',kind==='estructura'?'lado':'espesor']
 if(kind==='plantas')f.push('plantas')
 if(kind==='planos')f.push('escalaPlanta','escalaSeccion','escalaDetalle')
 return f
}
export function dimensionSchema(kind){
 return {type:'object',properties:Object.fromEntries(keys(kind).map(k=>[k,{type:'number'}])),required:keys(kind),additionalProperties:false}
}
export async function readRaster(uri){
 const img=new Image()
 if(!/^data:image\/(?:png|jpeg|webp);base64,/.test(uri))throw Error('Adjunta un plano en PNG, JPG o WebP.')
 img.src=uri;await img.decode()
 const c=document.createElement('canvas'),s=Math.min(1,2200/Math.max(img.width,img.height))
 c.width=img.width*s;c.height=img.height*s
 const g=c.getContext('2d',{willReadFrequently:true})
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height)
 const {data}=g.getImageData(0,0,c.width,c.height),binary=new Uint8Array(c.width*c.height)
 for(let p=0;p<binary.length;p++)binary[p]=data[p*4]*.3+data[p*4+1]*.6+data[p*4+2]*.1<114
 const ink=new Uint8Array(binary.length)
 for(let j=0;j<ink.length;j++){
  const [a,b,z]=[data[j*4],data[j*4+1],data[j*4+2]]
  ink[j]=a>145&&a-b>68&&a-z>55?2:a>175&&b>165&&Math.min(a,b)-z>67?3:z>95&&z-Math.max(a,b)>38?4:Math.max(a,b,z)-Math.min(a,b,z)<50&&a+b+z<510?1:0
 }
 return {w:c.width,h:c.height,binary,ink}
}
// Group neighbouring scan runs. Thin witness lines and text are excluded by component dimensions.
function bands(r,vertical=false,squares=false){
 const n=vertical?r.h:r.w,m=vertical?r.w:r.h,scale=Math.min(n,m),min=squares?scale*.015:scale*.035
 const at=(x,y)=>r.binary[vertical?x*r.w+y:y*r.w+x]
 const groups=[]
 for(let y=0;y<m;y++){
  for(let x=0;x<n;){
   if(!at(x,y)){x++;continue}
   const start=x
   while(x<n&&at(x,y))x++
   if(x-start<min)continue
   const prev=groups.findLast(v=>v.last===y-1&&Math.abs(v.start-start)+Math.abs(v.end-x)<Math.max(scale*.02,(x-start)*.14))
   if(prev){prev.last=y;prev.start=Math.max(prev.start,start);prev.end=Math.min(prev.end,x)}
   else groups.push({first:y,last:y,start,end:x})
  }
 }
 return groups.map(g=>({c:(g.first+g.last+1)/2,a:g.start,b:g.end,t:g.last+1-g.first}))
 .filter(l=>squares?l.t>=min&&l.t<scale*.07&&Math.abs(l.t-(l.b-l.a))<l.t*.25:l.t>=Math.max(4,scale*.005)&&l.t<scale*.06&&(l.b-l.a)>l.t*3)
}
export function vectorize(r,dim,kind){
 const merge=groups=>{
  const out=[]
  for(const g of groups){
   // A through-wall at a corner or T junction can split the parallel pixel runs.
   const h=out.find(l=>Math.abs(l.c-g.c)<Math.max(l.t,g.t)*.65&&Math.min(l.b,g.b)-Math.max(l.a,g.a)>Math.min(l.b-l.a,g.b-g.a)*.8)
   if(!h)out.push(g)
   else{
    const lo=Math.min(h.c-h.t/2,g.c-g.t/2),hi=Math.max(h.c+h.t/2,g.c+g.t/2)
    h.c=(lo+hi)/2;h.t=hi-lo
    h.a=Math.min(g.a,h.a);h.b=Math.max(g.b,h.b)
   }
  }
  return out
 }
 const refine=(groups,vertical)=>{
  for(const g of groups){
   // Locate the medial axis on cross sections away from columns and intersecting strokes.
   const centers=[]
   for(const f of [.21,.37,.53,.69,.83]){
    const x=Math.floor(g.a+(g.b-g.a)*f)
    const at=i=>r.binary[vertical?x*r.w+i:i*r.w+x]
    let a=Math.floor(g.c),b=a
    if(!at(a))continue
    while(a>0&&at(a-1))a--
    while(b<Math.max(r.w,r.h)&&at(b+1))b++
    if(b-a<g.t*2.7)centers.push((a+b+1)/2)
   }
   if(centers.length>=3)g.c=centers.sort((a,b)=>a-b)[Math.floor(centers.length/2)]
  }
  return groups
 }
 const hx=refine(merge(bands(r)),false),vz=refine(merge(bands(r,true)),true)
 const snap=(p,g,others)=>{
  const candidates=others.filter(o=>g.c>=o.a-g.t&&g.c<=o.b+g.t&&Math.abs(o.c-p)<=Math.max(g.t,o.t)*1.6)
  return candidates.sort((x,y)=>Math.abs(x.c-p)-Math.abs(y.c-p))[0]?.c??p
 }
 const raw=kind==='estructura'?bands(r,false,true).map(g=>[[(g.a+g.b)/2,g.c]]):
 [...hx.map(g=>[[snap(g.a,g,vz),g.c],[snap(g.b,g,vz),g.c]]),...vz.map(g=>[[g.c,snap(g.a,g,hx)],[g.c,snap(g.b,g,hx)]])]
 const points=raw.flat()
 if(!points.length||raw.length>180)throw Error('No distingo trazos ortogonales o apoyos suficientes. Revisa contraste y resolución.')
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
 if(w<r.w*.12||h<r.h*.12||Math.abs((w/h)/(dim.ancho/dim.fondo)-1)>.09)throw Error('El aspecto medido no coincide con las cotas exteriores leídas.')
 const pt=([u,v])=>[round((u-x)/w*dim.ancho),round((v-y)/h*dim.fondo)]
 const scaled=raw.map(l=>l.map(pt))
 if(kind==='red'||kind==='estructura')return scaled
 // Split a continuous axis where a T junction changes an internal partition into a façade.
 return scaled.flatMap(([a,b])=>{
  const k=a[0]===b[0]?1:0,u=1-k
  const ends=scaled.filter(([p,q])=>p[k]===q[k]&&p[k]>a[k]&&p[k]<b[k]&&(p[u]===a[u]||q[u]===a[u]))
  const cuts=[a]
  const limit=k?dim.ancho:dim.fondo
  if(a[u]>0&&a[u]<limit)for(const [p,q] of ends){
   const test=z=>scaled.some(([j,l])=>j[u]===l[u]&&j[u]===z&&j[k]<p[k]&&l[k]>p[k])
   const stepped=scaled.some(([j,l])=>j[u]===l[u]&&j[u]!==a[u]&&(j[k]===p[k]||l[k]===p[k])&&(j[u]===q[u]||j[u]===p[u]))
   if(stepped&&(!test(0)||!test(limit)))cuts.push(p[u]===a[u]?p:q)
  }
  cuts.push(b);cuts.sort((p,q)=>p[k]-q[k])
  return cuts.slice(1).map((q,i)=>[cuts[i],q])
 })
}
function pipeRoute(d,lines,v){
 const ends=lines.flat().filter(p=>lines.flat().filter(x=>dist(x,p)<.005).length===1)
 if(ends.length!==2)throw Error('El trazado no es una única red abierta.')
 let cur=ends.sort((p,q)=>p[0]-q[0]||p[1]-q[1])[0],off=0
 const pending=lines.slice()
 while(pending.length){
  const i=pending.findIndex(l=>l.some(p=>dist(p,cur)<.005))
  if(i<0)throw Error('Hay una discontinuidad en el trazado.')
  const [a,b]=pending.splice(i,1)[0],next=dist(cur,a)<.005?b:a
  const p=add(d,make('pipe',0,{a:cur,b:next,off,w:v.diametro,h:v.diametro,system:'Saneamiento',slopePct:v.pendiente}))
  off-=pipeDrop(p);cur=next
  if(pending.length)add(d,make('fitting',0,{a:cur,off,w:v.diametro,h:v.diametro,system:'Saneamiento',type:'Codo de saneamiento',elbow:true}))
 }
 if(connections(d).nets.length!==1)throw Error('Los conectores no forman una sola red.')
}
function structure(d,lines,v){
 const pts=lines.flat(),size=v.lado
 for(const a of pts){
  add(d,make('column',0,{a,w:size,h:v.altura,depth:size,topLevel:1}))
  add(d,make('footing',0,{a,w:size*3,depth:size*3,h:size,off:-size}))
  for(const k of [0,1]){
   const b=pts.filter(p=>Math.abs(p[1-k]-a[1-k])<.025&&p[k]>a[k]+.025).sort((a,b)=>a[k]-b[k])[0]
   if(b)add(d,make('beam',0,{a,b,w:size,h:size,off:v.altura-size}))
  }
 }
}
function dimensionPlan(d,lines,v){
 const points=lines.flat()
 const xs=[...new Set(points.map(p=>p[0]))].sort((a,b)=>a-b),zs=[...new Set(points.map(p=>p[1]))].sort((a,b)=>a-b)
 const gap=Math.min(v.ancho,v.fondo)*.1
 const dim=(l,a,b)=>add(d,make('dim',l,{a,b}))
 for(let l=0;l<(v.plantas||1);l++){
  dim(l,[0,-gap],[v.ancho,-gap])
  dim(l,[-gap,0],[-gap,v.fondo])
  if(xs.length>2)for(let i=1;i<xs.length;i++)dim(l,[xs[i-1],v.fondo+gap],[xs[i],v.fondo+gap])
  if(zs.length>2)for(let i=1;i<zs.length;i++)dim(l,[v.ancho+gap,zs[i-1]],[v.ancho+gap,zs[i]])
 }
}
function makePlan(d,lines,v,kind){
 if(kind==='red')return pipeRoute(d,lines,v)
 const levels=v.plantas||1
 d.levels=Array.from({length:levels+1},(_,i)=>({name:i===levels?'Cubierta':'Nivel '+(i+1),y:round(i*v.altura)}))
 if(kind==='estructura')return structure(d,lines,v)
 if(lines.length<4)throw Error('No se pudo identificar una planta cerrada.')
 for(let l=0;l<levels;l++){
  for(const [a,b] of lines)add(d,make('wall',l,{a,b,h:v.altura,w:v.espesor,topLevel:l+1,mat:kind==='deposito'?'Hormigón':'Enlucido blanco',type:'Muro '+Math.round(v.espesor*1000)+' mm'}))
  if(kind==='deposito')add(d,make('floor',l,{a:[0,0],b:[v.ancho,v.fondo],off:-v.espesor,h:v.espesor,mat:'Hormigón',type:'Losa de fondo'}))
 }
}
export async function reconstructDrawing({ctx,prompt,uri,kind,config,read,execute,onStep}){
 const trace=[],step=(name,args,result)=>{const s={name,args,result,ok:!!result.ok};trace.push(s);onStep?.(s)}
 const providerUsed=config.model+' · Visión local',current=ctx.getDoc?.()||ctx.D,initial=JSON.stringify(current.items)
 const selected=[...ctx.S.ids]
 try{
  if(config.provider!=='ollama'||config.endpoint)throw Error('La lectura de cotas está configurada para Ollama local.')
  if(kind!=='hueco'&&current.items.length&&!ctx.permitReset)return {ok:true,offerDrawing:true,trace,providerUsed,reply:'El documento actual ya tiene elementos. ¿Quieres que reconstruya el plano en un proyecto nuevo? Podrás volver al anterior con Deshacer.'}
  step('user_image_attached',{count:1},{ok:true})
  let raster,prediction
  if(['instalaciones','planta','presupuesto','datos'].includes(kind)){
   raster=await readRaster(uri)
   let chroma=0,transitions=0
   for(let i=1;i<raster.ink.length;i++){
    if(raster.ink[i]>=2)chroma++
    if(raster.ink[i]===1&&raster.ink[i-1]!==1)transitions++
   }
   if(kind==='instalaciones'||chroma>raster.ink.length*.001||transitions>raster.h*8){
    prediction=await inferDrawing(uri).catch(()=>null)
    if(prediction&&(prediction.width!==raster.w||prediction.height!==raster.h))prediction=null
    if(prediction&&(prediction.networkPixels>raster.ink.length*.002||prediction.regions.filter(r=>r.score>.5).length>=2))kind='instalaciones'
   }
  }
  const llm=await read(config,[{role:'user',text:prompt,images:[uri]}],undefined,readDrawingTool.name,{drawingSchema:dimensionSchema(kind)})
  if(!llm.ok)throw Error(llm.error)
  const v=JSON.parse(llm.text)
  const optional=k=>kind==='instalaciones'&&['escala','local'].includes(k)
  const unread=keys(kind).filter(k=>!Number.isFinite(v[k])||v[k]<0||v[k]===0&&!['antepecho','pendiente'].includes(k))
  // Number of storeys and non-planar dimensions can be confused with partial horizontal dimensions.
  if(kind==='plantas'&&!unread.includes('altura'))unread.push('altura')
  if(unread.length){
   // Check uncertain fields with a separate pass. Send only the original pixels and field names, never suggested values.
   const schema={type:'object',properties:Object.fromEntries(unread.map(k=>[k,{type:'number'}])),required:unread,additionalProperties:false}
   const repeat=await read(config,[{role:'user',text:'Revisa las anotaciones, cotas y el cajetín de esta imagen. Lee únicamente los campos solicitados.'+(kind==='instalaciones'?' El campo local representa una cota parcial de la planta. No inventes valores.':' Busca la altura y el espesor al pie de la planta, sin usar distancias horizontales.'),images:[uri]}],undefined,readDrawingTool.name,{drawingSchema:schema})
   if(repeat.ok){
    const retry=JSON.parse(repeat.text)
    for(const k of unread)if(Number.isFinite(retry[k]))v[k]=retry[k]
   }
   step('review_missing_dimensions',{fields:unread},{ok:repeat.ok})
  }
  for(const k of keys(kind))if(optional(k)&&!(v[k]>0&&v[k]<=1000))v[k]=null
  step('read_dimensioned_drawing',{}, {ok:true,readings:v})
  if(keys(kind).filter(k=>!optional(k)).some(k=>!Number.isFinite(v[k])||v[k]<0||v[k]>1000||(!v[k]&&!['antepecho','pendiente'].includes(k)))||v.espesor>3||v.lado>3||v.diametro>3||v.plantas>12||v.plantas&&!Number.isInteger(v.plantas))throw Error('Faltan cotas legibles o están fuera de rango.')
  const check=()=>{if(current!==(ctx.getDoc?.()||ctx.D)||initial!==JSON.stringify(current.items)||String(ctx.S.ids)!==String(selected))throw Error('El documento o la selección han cambiado durante la lectura.')}
  check()
  if(kind==='hueco'){
   const a={width:v.ancho,height:v.alto,sill:v.antepecho,distance:v.centro,curved:true}
   const cut=await execute('cut_wall_opening',a,ctx)
   step('cut_wall_opening',a,cut)
   if(!cut.ok)throw Error(cut.error)
   ctx.switchView('three');ctx.run?.('fit')
   return {ok:true,providerUsed,trace,reply:'Abertura alojada #'+cut.id+' · '+v.ancho+' × '+v.alto+' m. Revisa el alzado.'}
  }
  if(kind==='instalaciones'){
   const {d,source}=installationsDrawing(raster,v,prediction)
   if(prediction)step('segment_plan_local',{},{ok:true,model:'floorplan.pt',...source.prediction})
   const report=d.survey.spatial
   step('spatial_review',{},{ok:true,merged:report.merged,stairs:report.stairs,gaps:report.exterior.gaps?.length,held:report.held.length})
   check()
   ctx.resetDoc(d,'p0')
   ctx.switchView('p0')
   if(v.escala)ctx.S.scale='1 : '+v.escala
   ctx.run?.('fit')
   const net=d.survey.network
   step('connect_mep_ports',{},{ok:true,fittings:net.fittings,ports:net.ports,open:net.systems.reduce((sum,n)=>sum+n.open,0),review:net.review.length})
   step('vectorize_plan',{},{ok:true,segments:source.walls.length,networks:net.pipes,learned:!!prediction,view:ctx.S.view})
   await new Promise(resolve=>setTimeout(resolve,300))
   ctx.switchView('three');ctx.run?.('fit')
   step('lift_model',{},{ok:true,elements:d.items.length,view:ctx.S.view})
   return {ok:true,trace,providerUsed,reply:'**'+d.survey.source+'** · '+v.ancho+' × '+v.fondo+' m'+(v.escala?' · escala 1/'+v.escala:'')+(v.local?' · cota parcial '+v.local+' m':' · sin cota parcial confirmada')+'.\n'+d.items.filter(e=>e.k==='wall').length+' muros · '+(source.openings?.length||0)+' huecos · '+net.pipes+' tubos propuestos · '+net.fittings+' uniones · '+net.ports+' puertos enlazados.\n'+net.systems.reduce((sum,n)=>sum+n.open,0)+' extremos abiertos. '+net.review.length+' encuentros por revisar.\nContorno · '+report.exterior.source+' · '+report.held.length+' elementos retenidos. Altura inicial de 3 m.\nLas redes sin cota quedan en planta y en la vista esquemática MEP, fuera del presupuesto. Indica el color de la red, la cota del eje en metros y el DN para colocarla.'}
  }
  const lines=vectorize(raster||await readRaster(uri),v,kind)
  const d=blank('Reconstrucción del plano')
  makePlan(d,lines,v,kind)
  dimensionPlan(d,lines,v)
  validate(d)
  const files=[]
  if(['presupuesto','datos'].includes(kind)){
   d.bimControl={version:1,kind,estimated:{}}
   bindProject(d)
   if(kind==='presupuesto'){
    const rates=computeCypeBudget(d)
    d.prices=Object.fromEntries(rates._allLines.map(l=>[l.key,l.unitPrice]));d.bimControl.estimated={...d.prices}
   }
   syncProjectLinks(d)
   files.push(kind==='datos'?[deliveryBook(d),'Elementos.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']:[bc3(d),'Mediciones.bc3','application/octet-stream'])
  }
  if(kind==='planos')files.push([await createDrawingSet(d,v),'Planos.pdf','application/pdf'])
  validate(d);check()
  const fresh=ctx.permitReset||current.items.length>0
  if(fresh)ctx.resetDoc(d,'p0')
  else if(!ctx.transact(()=>Object.assign(current,d),'[IA] Reconstruir plano acotado'))throw Error('El modelo no pasó la validación.')
  ctx.switchView('p0');ctx.run?.('fit')
  step('vectorize_plan',{},{ok:true,segments:lines.length,view:ctx.S.view})
  await new Promise(resolve=>setTimeout(resolve,240))
  if((ctx.getDoc?.()||ctx.D)!==(fresh?d:current))throw Error('Ha cambiado el documento durante la reconstrucción.')
  ctx.switchView('three');ctx.run?.('fit')
  step('lift_model',{},{ok:true,elements:d.items.length,view:ctx.S.view})
  for(const f of files)ctx.saveBlob?.(...f)
  return {ok:true,trace,providerUsed,reply:'Lectura visual · '+v.ancho+' × '+v.fondo+' m. '+lines.length+' trazos o apoyos. Revisa la planta y la vista 3D.'+(files.length?'\n'+files[0][1]:'')+(kind==='presupuesto'?' · Precios internos orientativos.':'')}
 }catch(e){return {ok:false,trace,reply:e.message||String(e),providerUsed}}
}

