import {solveFrame} from './frame-solver.js'
import {profileOf} from './pbr-steel-cube.js'
import {femColorForUtil} from './fem-mep.js'
import {height,add,make} from './model.js'

// Presets are editable combinations, not code-compliance judgements.
export const combinations={
 'Sin mayorar':{G:1,Q:1,WL:1,SL:1,EQ:1,H:1},
 ELU:{G:1.35,Q:1.5,WL:.9,SL:.75,EQ:1,H:1},
 ELS:{G:1,Q:1,WL:.6,SL:.5,EQ:0,H:1},
 Viento:{G:1.35,Q:1.05,WL:1.5,SL:0,EQ:0,H:0}
}
export const caseIds=['G','Q','WL','SL','EQ','H']
export const frameKinds=['beam','column','member','brace']
export function frameCase(s){
 const id=String(s||'G')
 if(caseIds.includes(id))return id
 if(/sobrecarga|\bLL\b/i.test(id))return 'Q'
 if(/viento|\bWL\b/i.test(id))return 'WL'
 if(/nieve|\bSL\b/i.test(id))return 'SL'
 if(/sismo|\bEQ\b/i.test(id))return 'EQ'
 if(/hidro/i.test(id))return 'H'
 if(/peso|muerta|permanente|\bDL\b/i.test(id))return 'G'
 throw Error('Caso de carga sin identificar · '+id)
}
function factorsFor(d,name){
 const c=d.frameCombinations?.[name]||combinations[name]
 if(!c||typeof c!=='object'){
  if(caseIds.includes(name))return Object.fromEntries(caseIds.map(k=>[k,k===name?1:0]))
  throw Error('Combinación desconocida · '+name)
 }
 const out={}
 for(const key of caseIds){
  const n=c[key]??0
  if(!Number.isFinite(n))throw Error('Coeficiente no válido · '+key)
  out[key]=n
 }
 return out
}
export function frameAxis(d,e){
 const base=height(d,e)
 const vertical=e.k==='column'||e.vertical
 const z=base+(e.k==='beam'?e.h:0)
 const a=[e.a[0],-e.a[1],e.frameZA??(vertical?base:z)]
 const b=vertical?[a[0],a[1],e.frameZB??(base+e.h)]:[e.b[0],-e.b[1],e.frameZB??(e.k==='brace'?base+e.h:z)]
 return [a,b]
}
function properties(d,e,warnings){
 const p=profileOf(e),mat=d.materialMeta?.[e.mat]||{},name=e.mat
 const E=(mat.young||((p||name==='Acero')?210:name==='Aluminio'?69:/(roble|cedro)/i.test(name)?11:31))*1e6
 const G=E/(2*(1+(mat.poisson??(p?0.3:0.2))))
 const b=p?.b||e.w,h=p?.h||(e.k==='column'||e.vertical?e.depth||b:e.h)
 const A=p?p.A*1e-4:b*h,Iy=p?p.Iy*1e-8:b*h**3/12,Iz=p?p.Iz*1e-8:h*b**3/12
 const l=Math.max(b,h),s=Math.min(b,h),r=s/l
 let J=l*s**3*(1/3-.21*r*(1-r**4/12))
 if(p?.shape==='CHS')J=2*Iy
 else if(p?.shape==='RHS')J=4*((b-p.tw)*(h-p.tf))**2/(2*(h-p.tf)/p.tw+2*(b-p.tw)/p.tf)
 else if(p)J=((h-2*p.tf)*p.tw**3+2*b*p.tf**3)/3
 const section=p?.name||Math.round(b*1000)+' × '+Math.round(h*1000)+' mm'
 if(!mat.young&&!e.frameSection?.E)warnings.add('Módulo E supuesto para '+name+' · '+E/1e6+' GPa.')
 if(!e.frameSection?.J)warnings.add('Constante torsional estimada por geometría de sección.')
 const fd=mat.yieldStr?mat.yieldStr*1000:null
 const props={E,G,A,Iy,Iz,J,fd,section,b,h}
 for(const key of ['E','G','A','Iy','Iz','J','fd','b','h','up'])if(e.frameSection?.[key]!=null)props[key]=e.frameSection[key]
 return props
}
const difference=(a,b)=>a.map((v,i)=>v-b[i])
const distance=(a,b)=>Math.hypot(...difference(a,b))
export function compileFrame(d,options={}){
 const combo=options.combo||'Sin mayorar',factors=factorsFor(d,combo),warnings=new Set()
 const selected=options.memberIds?.length?new Set(options.memberIds.map(Number)):null
 const byId=new Map(d.items.map(e=>[e.id,e]))
 const members=[],nodes=[],loads=[],axis=new Map(),tol=.002
 const include=e=>!selected||selected.has(e.id)||d.items.some(v=>v.sourceId===e.id&&selected.has(v.id))
 function node(xyz){
  const existing=nodes.find(n=>distance(n.xyz,xyz)<=tol)
  if(existing)return existing
  const n={id:nodes.length+1,xyz}
  nodes.push(n)
  return n
 }
 for(const e of d.items){
  if(!frameKinds.includes(e.k)||!include(e)||e.sourceId&&byId.has(e.sourceId))continue
  if(e.curve)throw Error('Discretiza la barra curva #'+e.id+' antes del cálculo lineal.')
  const [a,b]=frameAxis(d,e)
  if(distance(a,b)<=tol)throw Error('Barra #'+e.id+' sin longitud analítica.')
  axis.set(e.id,{a,b,e,props:properties(d,e,warnings),start:node(a),end:node(b)})
  if(e.k==='beam'&&e.frameZA==null)warnings.add('Las vigas toman como referencia la cara superior. Se han usado las cotas analíticas explícitas donde estaban definidas.')
 }
 if(!axis.size)throw Error('Selecciona vigas, pilares o miembros para el modelo de barras.')
 if(d.items.some(e=>['anaPanel','truss','anaLink'].includes(e.k)))warnings.add('Los paneles, las cerchas completas y los vínculos requieren discretización y quedan fuera del pórtico.')
 function station({a,b},p){
  const v=difference(b,a),delta=difference(p,a)
  const t=delta.reduce((s,n,i)=>s+n*v[i],0)/distance(a,b)**2
  if(t<0||t>1||distance(p,a.map((x,j)=>x+t*v[j]))>tol)return null
  return t
 }
 function supportNode(e){
  const ref=axis.get(e.frameTarget||e.sourceId)
  if(ref&&e.frameEnd)return e.frameEnd==='B'?ref.end:ref.start
  const p=[e.a[0],-e.a[1],height(d,e)]
  const hit=nodes.find(n=>distance(n.xyz,p)<=tol)
  if(hit)return hit
  const pool=ref?[ref]:[...axis.values()]
  if(pool.some(m=>station(m,p)!=null))return node(p)
  if(selected&&!ref)return null
  throw Error('El elemento #'+e.id+' no está sobre un nudo o eje analítico. Verifica nivel y desfase.')
 }
 const distributed=[]
 for(const e of d.items){
  if(e.k!=='loads'&&e.k!=='boundary')continue
  if(e.frameTarget&&!axis.has(e.frameTarget)){
   if(selected)continue
   throw Error('Falta la barra #'+e.frameTarget+' de la acción #'+e.id)
  }
  if(e.k==='boundary'){
   const n=supportNode(e)
   if(!n)continue
   const kind=e.supportType||e.type
   if(/resorte/i.test(kind)&&!e.spring)throw Error('Define las seis rigideces del resorte #'+e.id)
   const mask=e.fixity||(/resorte/i.test(kind)?[0,0,0,0,0,0]:/pinned|articulado/i.test(kind)?[1,1,1,0,0,0]:/roller|deslizadera/i.test(kind)?[0,0,1,0,0,0]:[1,1,1,1,1,1])
   n.fixed=mask.map((v,i)=>v||n.fixed?.[i]||0)
   if(e.spring)n.spring=e.spring.map((v,i)=>v+(n.spring?.[i]??0))
  }else{
   const cs=frameCase(e.loadCase||e.type),v=[e.fx??0,e.fy??0,e.fz??0]
   if(/superficial/i.test(e.type)&&!e.tributaryWidth)throw Error('Indica el ancho tributario de la carga superficial #'+e.id)
   if(e.frameMode==='line'||!e.frameMode&&e.b&&!/puntual/i.test(e.type)){
    let m=axis.get(e.frameTarget)
    if(!m){
     const a=[e.a[0],-e.a[1],height(d,e)],b=[e.b[0],-e.b[1],height(d,e)]
     const list=[...axis.values()].filter(r=>distance(r.a,a)<=tol&&distance(r.b,b)<=tol||distance(r.a,b)<=tol&&distance(r.b,a)<=tol)
     if(!list.length&&selected)continue
     if(list.length!==1)throw Error('Asocia explícitamente la carga lineal #'+e.id+' a una barra completa.')
     m=list[0]
     if(e.endVector&&distance(m.a,b)<=tol){distributed.push({m,case:cs,vector:e.endVector,end:v});continue}
    }
    const w=e.tributaryWidth||1
    distributed.push({m,case:cs,vector:v.map(q=>q*w),end:(e.endVector||v).map(q=>q*w)})
   }else{
    const n=supportNode(e)
    if(n)loads.push({case:cs,node:n.id,vector:[...v,e.mx??0,e.my??0,e.mz??0]})
   }
  }
 }
 if(!nodes.some(n=>n.fixed?.some(Boolean)||n.spring?.some(Boolean)))throw Error('Faltan apoyos definidos en los nudos de este pórtico.')
 const seen=new Set()
 for(const m of axis.values()){
  const stations=nodes.map(n=>({n,t:n===m.start?0:n===m.end?1:station(m,n.xyz)})).filter(r=>r.t!=null).sort((a,b)=>a.t-b.t)
  if(options.selfWeight){
   const density=d.materialMeta?.[m.e.mat]?.density||m.e.frameSection?.density
   if(!(density>0))throw Error('Se requiere la densidad en kg/m³ para el peso propio de #'+m.e.id)
   const load=[0,0,-density*9.80665*m.props.A/1000]
   distributed.push({m,case:'G',vector:load,end:load})
  }
  for(let i=1;i<stations.length;i++){
   const start=stations[i-1],end=stations[i],a=start.n.id,b=end.n.id
   const k=[a,b].sort((a,b)=>a-b).join(':')
   if(seen.has(k))throw Error('Hay dos barras superpuestas en los nudos '+k)
   seen.add(k)
   const id=members.length+1
   members.push({...m.props,id,a,b,element:m.e.id,station:start.t*distance(m.a,m.b)})
   for(const ld of distributed.filter(q=>q.m===m)){
    const at=t=>ld.vector.map((v,j)=>v+(ld.end[j]-v)*t)
    loads.push({member:id,case:ld.case,vector:at(start.t),end:at(end.t)})
   }
  }
 }
 if(!loads.some(l=>factors[l.case]&&(l.vector.some(Boolean)||l.end?.some(Boolean))))throw Error('No hay cargas activas para '+combo+'. Define acciones y coeficientes.')
 return {nodes,members,loads,factors,combo,warnings:[...warnings]}
}

export function createFrameAction(d,id,action){
 const target=d.items.find(e=>e.id===Number(id)&&frameKinds.includes(e.k))
 if(!target)throw Error('Selecciona una barra de pórtico.')
 const e=d.items.find(e=>e.id===target.sourceId)||target
 const [a,b]=frameAxis(d,e)
 const frameEnd=action.end==='B'?'B':'A'
 const pos=frameEnd==='B'?b:a
 const props={frameTarget:e.id,frameEnd,a:[pos[0],-pos[1]],off:pos[2]-d.levels[e.l].y,mat:'Rojo'}
 if(action.kind==='support'){
  const type=action.support||'Empotramiento (Fijo)'
  const modes={'Fijo':[1,1,1,1,1,1],'Empotramiento (Fijo)':[1,1,1,1,1,1],'Articulado':[1,1,1,0,0,0],'Rodillo Z':[0,0,1,0,0,0],'Horquilla':[1,1,1,1,0,0]}
  if(!Object.hasOwn(modes,type))throw Error('Tipo de apoyo desconocido.')
  if(d.items.some(i=>i.k==='boundary'&&i.frameTarget===e.id&&i.frameEnd===frameEnd))throw Error('Ya hay un apoyo en ese extremo.')
  return add(d,make('boundary',e.l,{...props,fixity:modes[type],type,supportType:type,label:type}))
 }
 const cs=frameCase(action.case)
 const vec=action.vector
 if(!Array.isArray(vec)||vec.length!==3||!vec.every(Number.isFinite))throw Error('Fuerzas X, Y, Z incompletas.')
 if(!['point','line'].includes(action.kind))throw Error('Indica carga puntual o lineal.')
 const linear=action.kind==='line'
 const endVector=linear?(action.endVector||vec):vec
 if(!Array.isArray(endVector)||endVector.length!==3||!endVector.every(Number.isFinite)||![...vec,...endVector].some(Boolean))throw Error('Revisa la magnitud de las cargas.')
 const [fx,fy,fz]=vec
 const type=(linear?'Carga lineal (kN/m)':'Carga puntual (kN)')+' · '+cs
 if(linear)Object.assign(props,{a:[a[0],-a[1]],off:a[2]-d.levels[e.l].y,frameEnd:'A',endVector})
 const end=linear?[b[0],-b[1]]:props.a
 const tip=Math.hypot(end[0]-props.a[0],end[1]-props.a[1])<.001?[props.a[0]+.02,props.a[1]]:end
 return add(d,make('loads',e.l,{...props,frameMode:action.kind,loadCase:cs,b:tip,fx,fy,fz,type,label:cs+' · '+vec.join(', ')+(linear?' kN/m':' kN')}))
}

export function frameWorker(frame){
 if(typeof Worker==='undefined'&&typeof window==='undefined')return Promise.resolve(solveFrame(frame))
 return new Promise((resolve,reject)=>{
  const src='const solve=('+solveFrame.toString()+');onmessage=({data})=>{try{postMessage({result:solve(data)})}catch(e){postMessage({error:e.message})}}'
  const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
  let worker,timer
  const stop=()=>{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)}
  try{
   worker=new Worker(url,{name:'GABI · Pórtico 3D'})
   timer=setTimeout(()=>{stop();reject(Error('Se excedió el tiempo de cálculo del pórtico.'))},60000)
   worker.onmessage=({data})=>{stop();if(data.error)reject(Error(data.error));else resolve(data.result)}
   worker.onerror=e=>{stop();reject(Error(e.message||'No se pudo iniciar el trabajador FEM.'))}
   worker.postMessage(frame)
  }catch(e){stop();reject(e)}
 })
}
export async function solveProjectFrame(d,options={}){
 const frame=compileFrame(d,options)
 const signature=JSON.stringify(frame)
 const solved=await frameWorker(frame)
 if(JSON.stringify(compileFrame(d,options))!==signature)throw Error('El modelo analítico cambió durante el cálculo. Ejecuta el análisis de nuevo.')
 const results=new Map()
 for(const m of solved.members){
  const sec=frame.members[m.id-1],e=d.items.find(e=>e.id===sec.element)
  const r=results.get(e.id)||{id:e.id,type:e.type,section:sec.section,L:0,moment:0,shear:0,deflMm:0,axial:0,torsion:0,stress:0}
  m.element=e.id
  r.L+=m.L
  for(const s of m.samples){
   r.moment=Math.max(r.moment,Math.hypot(s.My,s.Mz))
   r.shear=Math.max(r.shear,Math.hypot(s.Vy,s.Vz))
   r.deflMm=Math.max(r.deflMm,Math.hypot(...s.u)*1000)
   r.axial=Math.max(r.axial,Math.abs(s.N));r.torsion=Math.max(r.torsion,Math.abs(s.T))
   r.stress=Math.max(r.stress,(Math.abs(s.N)/sec.A+Math.abs(s.My)*sec.h/(2*sec.Iy)+Math.abs(s.Mz)*sec.b/(2*sec.Iz))/1000)
  }
  r.util=sec.fd>0?r.stress*1000/sec.fd:null
  r.utilPct=r.util==null?null:Math.round(100*r.util)
  results.set(e.id,r)
 }
 const peak=Math.max(1e-10,...[...results.values()].map(r=>r.stress))
 for(const r of results.values())r.color=femColorForUtil(r.stress/peak)
 return {frame,solved,results,peak,rows:[...results.values()]}
}
export function attachFrame(S,analysis,kind='My'){
 S.femHeatmap=analysis.results
 S.frameDiagram={solved:analysis.solved,peak:analysis.peak,kind}
}
export function clearFrame(S){
 S.femHeatmap=null;S.frameDiagram=null
}


// Keep analytical symbols and their metadata attached across reshaping and level edits.
export function syncFrameActions(d,previous){
 if(!d.items.some(e=>e.frameTarget))return
 const byId=new Map(d.items.map(e=>[e.id,e]))
 const orphaned=new Set()
 for(const e of d.items){
  if(!['boundary','loads'].includes(e.k)||!e.frameTarget)continue
  const target=byId.get(e.frameTarget)
  if(!target){
   if(previous?.items.some(o=>o.id===e.frameTarget))orphaned.add(e.id)
   continue
  }
  const [a,b]=frameAxis(d,target),p=e.frameEnd==='B'?b:a
  e.l=target.l;e.off=p[2]-d.levels[target.l].y;e.a=[p[0],-p[1]]
  if(e.k==='loads'){
   const linear=e.frameMode==='line'
   e.b=linear&&Math.hypot(a[0]-b[0],a[1]-b[1])>=.001?[b[0],-b[1]]:[e.a[0]+.02,e.a[1]]
   e.frameRise=linear?b[2]-a[2]:0
   e.frameRun=linear?Math.hypot(a[0]-b[0],a[1]-b[1]):0
  }
 }
 if(orphaned.size)d.items=d.items.filter(e=>!orphaned.has(e.id))
}
