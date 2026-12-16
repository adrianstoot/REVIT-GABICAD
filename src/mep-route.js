import {add,make,get,validate,dist,len,height} from './model.js'
import {connections,domain,network,portLevel,pipeDrop} from './services.js'
import {serviceObstacles,orthogonalPath,checkPath} from './spatial-router.js'
import {propagateMEP} from './fem-mep.js'

const rounded=n=>+n.toFixed(7)
const unit=(a,b)=>a.map((v,i)=>(b[i]-v)/dist(a,b))
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const type={Fontanería:'pipe',Climatización:'duct',Electricidad:'conduit'}
const fit={pipe:'fitting',duct:'fitduct',conduit:'conduitFitting'}
const check=(n,a,b,text)=>{if(!Number.isFinite(n)||n<a||n>b)throw Error(text);return n}
function sizes(e){
 return e.family?[e.diameter||e.width,e.diameter||e.height]:e.b?[e.w,e.h]:[e.portWidth||e.portDiameter,e.portHeight||e.portDiameter]
}
function terminal(d,g,id,port){
 const owner=get(d,id)
 if(!owner)throw Error('Conector sin propietario · #'+id)
 const open=g.unconnected.filter(r=>r.id===id&&(port==null||r.connector===port))
 if(open.length!==1)throw Error('Se necesita un único conector libre en #'+id+'. Especifica el índice de puerto si hay varios.')
 const pt=open[0],node=g.byKey.get(pt.connector==null?id:id+':'+pt.connector)
 let outward
 if(node.b){
  if(!['pipe','duct','conduit'].includes(node.k))throw Error('Tipo de tramo sin transición definida.')
  outward=unit(dist(pt.p,node.a)<.001?node.b:node.a,pt.p)
 }else if(node.family&&dist(owner.a,pt.p)>.001)outward=unit(owner.a,pt.p)
 return {...pt,owner,node,outward,domain:node.domain,system:node.system,dimensions:sizes(node)}
}
function bounds(e,y1,y2,clearance,ignore){
 const flange=e.k==='duct'?.032:e.h*.15
 return {low:Math.min(y1,y2)-e.h/2-flange,high:Math.max(y1,y2)+e.h/2+flange,radius:e.w/2+flange,ignore,clearance}
}
export function auditRoutes(d,ids=[],clearance=.035){
 const g=connections(d)
 const scope=g.nets.filter(n=>!ids.length||ids.some(i=>n.ids.includes(i)))
 const members=new Set(scope.flatMap(n=>n.ids))
 const problems=[]
 const segments=d.items.filter(e=>members.has(e.id)&&fit[e.k])
 for(const e of segments){
  const ignore=[e.id,...(g.edges.get(e.id)||[])]
  const obs=serviceObstacles(d,bounds(e,portLevel(d,e),portLevel(d,e,1),clearance,ignore))
  for(const other of checkPath([e.a,e.b],obs))problems.push([e.id,other])
 }
 const open=scope.reduce((a,n)=>a+n.open,0)
 return {ok:true,segments:segments.length,systems:scope.length,unconnected:open,clashes:problems.length,issues:problems.slice(0,40),openIds:[...new Set(g.unconnected.filter(p=>members.has(p.id)).map(p=>p.id))].slice(0,40),clearance}
}
function connect(d,params){
 const {startId,endId,startPort,endPort}=params
 if(startId===endId)throw Error('Selecciona dos elementos diferentes.')
 const g=connections(d)
 let a=terminal(d,g,startId,startPort),b=terminal(d,g,endId,endPort)
 if(a.node.l!==b.node.l||a.domain!==b.domain||a.system!==b.system)throw Error('Los conectores deben compartir nivel, disciplina y sistema.')
 if(a.y<b.y)[a,b]=[b,a]
 const k=type[a.domain],l=a.node.l,system=a.system,base=d.levels[l].y
 const drop=a.y-b.y,gravity=system==='Saneamiento'
 if(drop>.00001&&!gravity)throw Error('Las cotas no coinciden. Define un montante para cambiar de elevación.')
 if(gravity&&drop<=.00001)throw Error('Indica una diferencia de cota para saneamiento por gravedad.')
 const def=make(k,l)
 const dimensions=[a,b].map((e,i)=>{
  const w=e.dimensions[0]??params.width??[a,b][1-i].dimensions[0]??def.w
  const h=k==='duct'?e.dimensions[1]??params.height??[a,b][1-i].dimensions[1]??def.h:w
  return [check(w,.006,4,'Ancho de conector inválido'),check(h,.006,4,'Altura de conector inválida')]
 })
 const w=Math.max(...dimensions.map(p=>p[0])),h=Math.max(...dimensions.map(p=>p[1]))
 const transition=dist(...dimensions)>.0005
 if(transition&&gravity)throw Error('El cambio de diámetro en saneamiento requiere definir las bateas.')
 const clearance=check(params.clearance??d.mepSettings?.routeClearance??.035,0,1,'Holgura inválida.')
 const obs=serviceObstacles(d,bounds({k,w,h},a.y,b.y,clearance,[startId,endId]))
 const path=orthogonalPath(a.p,b.p,obs,{startDir:a.outward,endDir:b.outward,minLeg:Math.max(w*1.6,.12),turn:Math.max(w*2,.4)})
 if(path.length<2||checkPath(path,obs).length)throw Error('No hay espacio libre para el recorrido.')
 if([a,b].some(e=>e.outward&&e.node.b&&Math.abs(cross(e.outward,unit(path[e===a?0:path.length-1],path[e===a?1:path.length-2])))>.001))throw Error('El tramo de llegada requiere un codo oblicuo.')
 let split=-1
 if(transition){
  for(let i=1;i<path.length;i++)if(dist(path[i-1],path[i])>=w*3.5&&(split<0||dist(path[i-1],path[i])>dist(path[split-1],path[split])))split=i
  if(split<0)throw Error('Falta longitud para colocar la transición.')
  path.splice(split,0,path[split].map((n,i)=>(n+path[split-1][i])/2))
 }
 const length=path.slice(1).reduce((s,p,i)=>s+dist(p,path[i]),0)
 const slopePct=check(drop/length*100,0,100,'Pendiente imposible.')
 if(params.minSlope!=null&&slopePct+1e-6<params.minSlope)throw Error('El recorrido incumple la pendiente mínima solicitada.')
 const pipes=[],fittings=[]
 let y=a.y
 const routeId='MEP-'+(d.seq+1),routeEnds=[startId,endId]
 for(let i=1;i<path.length;i++){
  const [width,depth]=dimensions[transition&&i>split?1:0]
  const e=add(d,make(k,l,{a:[...path[i-1]],b:[...path[i]],off:y-base-depth/2,w:width,h:depth,system,routeId,routeEnds,slopePct,routeClearance:clearance}))
  y-=pipeDrop(e)
  pipes.push(e)
 }
 if(Math.abs(y-b.y)>.00002)throw Error('Desajuste de cotas en el extremo.')
 for(let i=1;i<path.length-1;i++){
  const p=path[i],left=pipes[i-1],right=pipes[i]
  const axis=portLevel(d,right),isReducer=i===split
  const ports=[left,right].map((e,j)=>({axis:unit(p,j?e.b:e.a),id:e.id,d:e.w,h:e.h,arm:Math.min(e.w*.95,len(e)*.4),dy:(j?-1:1)*slopePct/100}))
  const title=isReducer?k==='duct'?'Transición rectangular':'Reducción concéntrica':'Codo 90°'
  const f=add(d,make(fit[k],l,{a:[...p],system,routeId,routeEnds,type:title+' · '+system,off:axis-base-Math.max(left.h,right.h)/2,
   w:Math.max(left.w,right.w),h:Math.max(left.h,right.h),routePorts:ports,elbow:!isReducer,
   ...(isReducer?{rot:Math.atan2(ports[1].axis[1],ports[1].axis[0]),...(k==='duct'?{transition:dimensions}:{reduction:[left.w,right.w]})}:{})}))
  if(isReducer){
   left.restrictB={id:f.id,depth:f.w*.675}
   right.restrictA={id:f.id,depth:f.w*.675}
  }
  fittings.push(f)
 }
 const graph=connections(d),connected=graph.nets.find(n=>n.ids.includes(pipes[0].id))
 if(!connected||!routeEnds.every(id=>connected.ids.includes(id))||connected.open!==0||fittings.some(f=>!f.routePorts.every(t=>graph.edges.get(f.id)?.has(t.id))))throw Error('La red no queda cerrada. Se cancela el trazado.')
 return {ok:true,ids:[...pipes,...fittings].map(e=>e.id),segments:pipes.length,elbows:fittings.filter(e=>e.elbow).length,transitions:Number(transition),system,routeId,clearance,path,length:rounded(length),unconnected:connected.open,projectOpen:graph.unconnected.length,clashes:0,obstacles:obs.length,axis:[a.y,b.y],slopePct:rounded(slopePct),...(gravity?{invert:[rounded(a.y-h/2),rounded(b.y-h/2)]}:{})}
}
export function routeBetween(d,args){
 const draft=structuredClone(d)
 const result=connect(draft,args)
 validate(draft)
 for(const el of draft.items.slice(d.items.length))add(d,el)
 return result
}


const stock={pipe:[15,20,25,32,40,50,63,75,90,110,125,140,160,180,200,225,250,280,315,355,400,450,500,630,800,1000],
 duct:[100,125,150,175,200,225,250,275,300,350,400,450,500,550,600,650,700,750,800,900,1000,1200,1400,1600,1800,2000]}
export function sizeConnected(d,id,maxVelocity,apply=false){
 const draft=structuredClone(d)
 const e=get(draft,id)
 if(!e||!stock[e.k])throw Error('Selecciona una tubería o un conducto.')
 check(maxVelocity,.05,60,'Indica una velocidad límite en m/s.')
 if(e.system==='Saneamiento')throw Error('Calcula el saneamiento a lámina libre desde Análisis.')
 const initial=connections(draft),net=initial.nets.find(n=>n.ids.includes(id))
 const parts=net.ids.map(n=>get(draft,n)),runs=parts.filter(s=>e.k===s.k)
 const totals=propagateMEP(draft)
 const flow=Math.max(...runs.map(s=>totals.get(s.id)?.flow||0))
 if(flow<=0)throw Error('La red no declara caudal terminal en l/s.')
 const circular=e.k==='pipe'
 const area=n=>circular?Math.PI*n*n/4:n*n
 const size=stock[e.k].map(mm=>mm/1000).find(n=>flow*.001<=maxVelocity*area(n))
 if(!size)throw Error('El caudal supera el catálogo de tamaños.')
 const v=rounded(flow*.001/area(size)),report={ok:true,segments:runs.length,sizeMm:size*1000,flow,velocity:v,maxVelocity,applied:false,unconnected:net.open,ids:runs.map(p=>p.id)}
 if(!apply)return report
 if(net.open||parts.some(s=>s.pin||s.reduction||s.transition||s.b&&s.k!==e.k))throw Error('Cierra la red y revisa elementos fijados, mixtos o transiciones antes de redimensionar.')
 for(const p of parts.filter(p=>p.k===e.k||p.k===fit[e.k])){
  const axis=portLevel(draft,p)
  p.w=size;p.h=size;p.off=axis-size/2-draft.levels[p.l].y
  if(p.b&&len(p)<size*1.6)throw Error('El tramo #'+p.id+' es demasiado corto para el nuevo tamaño.')
  for(const port of p.routePorts||[]){port.h=size;port.d=size;port.arm=Math.min(size*.95,len(get(draft,port.id))*.4)}
 }
 const recalc=connections(draft).nets.find(n=>n.ids.includes(id))
 if(!recalc||recalc.open||recalc.ids.length!==net.ids.length||!net.ids.every(i=>recalc.ids.includes(i)))throw Error('Se necesita una transición en los conectores fijos.')
 const audit=auditRoutes(draft,[id],Math.max(.035,...runs.map(s=>s.routeClearance||0)))
 if(audit.clashes)throw Error('El nuevo tamaño invade una reserva de espacio. Revisa #'+audit.issues[0].join(' y #'))
 validate(draft)
 for(const p of parts.filter(p=>p.k===e.k||p.k===fit[e.k]))Object.assign(get(d,p.id),p)
 return {...report,applied:true}
}
const positive={type:'number',exclusiveMinimum:0},idx={type:'integer',minimum:0}
export const ROUTE_TOOLS=[
 {name:'audit_mep_and_autoroute',description:'Revisa conectores abiertos y reservas espaciales. Con op=connect crea tramos entre dos conectores libres, codos y transiciones en el mismo nivel. Holgura en metros.',parameters:{type:'object',properties:{op:{type:'string',enum:['audit','connect']},startId:idx,endId:idx,startPort:idx,endPort:idx,width:positive,height:positive,clearance:{type:'number',minimum:0,maximum:1},minSlope:{type:'number',minimum:0,maximum:100}},required:['op']}},
 {name:'size_mep_network',description:'Predimensiona por velocidad límite en m/s y los caudales indicados en l/s. Sección uniforme circular o cuadrada. apply=true solo para aplicar un cambio solicitado.',parameters:{type:'object',properties:{id:idx,maxVelocity:positive,apply:{type:'boolean'}},required:['maxVelocity']}}
]
export function routeRequest(text){
 const q=text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const refs=[...q.matchAll(/#(\d+)(?:\.(\d+))?/g)]
 const number=v=>Number(v.replace(',','.'))
 if(/^(?:audita|revisa|comprueba|analiza)\b.*(?:conectores abiertos|conexion(?:es)? mep|trazado mep|ruta mep|red mep)/.test(q))return {name:'audit_mep_and_autoroute',args:{op:'audit'},text}
 if(/^(?:conecta|enruta|traza|une)\b.*(?:mep|conector|tuberia|conducto|tramos|red|#\d+)/.test(q)&&!/\b(?:sin crear|no apliques|sin modificar|no cambies)\b/.test(q)){
  const margin=q.match(/holgura (?:de )?(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/)
  const minimum=q.match(/pendiente (?:minima )?(?:de )?(\d+(?:[.,]\d+)?)\s*%/)
  const args={op:'connect'}
  if(refs.length&&refs.length!==2)return {error:'Especifica los dos conectores que quieres unir.'}
  refs.forEach((v,i)=>{const k=i?'end':'start';args[k+'Id']=+v[1];if(v[2])args[k+'Port']=+v[2]})
  if(margin)args.clearance=number(margin[1])*({mm:.001,cm:.01,m:1})[margin[2]]
  if(minimum)args.minSlope=number(minimum[1])
  return {name:'audit_mep_and_autoroute',args,text}
 }
 if(/^(?:predimensiona|dimensiona|calcula el (?:diametro|tamano))\b.*(?:red|tuberia|conducto|mep)/.test(q)){
  const v=q.match(/(\d+(?:[.,]\d+)?)\s*m\/s/)
  if(!v)return {error:'Indica el límite de velocidad en m/s.'}
  return {name:'size_mep_network',args:{...(refs[0]?{id:+refs[0][1]}:{}),apply:q.startsWith('dimensiona')&&!/\b(?:sin|no)\b/.test(q),maxVelocity:number(v[1])},text}
 }
}
export function runRouting(name,args,ctx){
 const d=ctx.getDoc?.()||ctx.D,ids=ctx.S.ids
 if(name==='audit_mep_and_autoroute'&&args.op==='audit')return auditRoutes(d,ids)
 const sizing=name==='size_mep_network'
 const id=args.id??(ids.length===1?ids[0]:null)
 if(sizing&&!args.apply)return sizeConnected(d,id,args.maxVelocity)
 if(ctx.questionOnly||!sizing&&args.op!=='connect')throw Error('Se necesita una orden directa de modificación.')
 if(ctx.userPrompt){
  const intent=routeRequest(ctx.userPrompt)
  if(!intent||intent.name!==name||sizing&&!intent.args.apply||!sizing&&intent.args.op!=='connect')throw Error('Confirma los elementos y la operación MEP.')
  for(const key of ['startId','endId','startPort','endPort','clearance','minSlope','id','maxVelocity'])if(args[key]!==intent.args[key])throw Error('La orden no coincide con los parámetros MEP.')
 }
 const options={...args}
 if(!sizing&&options.startId==null&&options.endId==null&&ids.length===2)[options.startId,options.endId]=ids
 let result
 if(!ctx.transact(()=>{result=sizing?sizeConnected(d,id,args.maxVelocity,true):routeBetween(d,options)},sizing?'[IA] Dimensionar red':'[IA] Conectar red MEP'))throw Error('No se pudo aplicar la operación MEP.')
 ctx.choose(result.ids,false)
 ctx.refresh?.()
 return result
}
export function routingSummary(name,r){
 if(name==='size_mep_network')return (r.applied?'Sección aplicada':'Sección propuesta')+' · '+r.sizeMm+' mm · '+r.flow+' l/s · '+r.velocity+' m/s. Cálculo por velocidad, pendiente de verificación hidráulica.'
 if(!r.path)return r.systems+' redes · '+r.segments+' tramos · '+r.unconnected+' conectores libres · '+r.clashes+' interferencias de reserva.'+(r.openIds.length?'\nRevisa #'+r.openIds.join(', #'):'')
 return r.system+' · '+r.segments+' tramos · '+r.elbows+' codos · '+r.transitions+(r.transitions===1?' transición':' transiciones')+' · '+r.length.toLocaleString('es-ES',{maximumFractionDigits:4})+' m.\nRed conectada sin extremos libres. Quedan '+r.projectOpen+' conectores abiertos en el proyecto.'+(r.invert?'\nBateas '+r.invert.join(' → ')+' m · pendiente '+r.slopePct+' %':'')
}

