// Fit physical graphs to image evidence. A plain crossing never establishes a connection.
import {routingNet} from './ai-routing-weights.js'
import {make,add} from './model.js'
import {connections} from './services.js'
const norm=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]]
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const at=(a,v,t)=>[a[0]+v[0]*t,a[1]+v[1]*t]
const colors={red:[2,'#d42d29','Red roja',-.35],yellow:[3,'#e1b31a','Red amarilla',-.56],blue:[4,'#4053b2','Red azul',-.77],green:[5,'#199669','Red verde',-.95]}
export function predictJoint(raster,p,thickness,color){
 let x=[]
 for(let i=0;i<8;i++){
  const u=Math.cos(i*Math.PI/4),v=Math.sin(i*Math.PI/4)
  for(const d of [1.55,2.4,3.4,4.6]){
   let f=0
   for(const s of [-.22,0,.22]){
    const a=Math.round(p[0]+thickness*(u*d-v*s)),b=Math.round(p[1]+thickness*(v*d+u*s))
    if(a>=0&&a<raster.w&&b>=0&&b<raster.h&&raster.ink[b*raster.w+a]===colors[color][0])f+=1/3
   }
   x.push(f)
  }
 }
 for(const layer of routingNet.layers){
  const last=layer===routingNet.layers.at(-1)
  x=layer.weights.map((row,i)=>{
   const z=row.reduce((acc,w,j)=>acc+x[j]*w,layer.bias[i])
   return last?z:Math.max(0,z)
  })
 }
 const m=Math.max(...x)
 return {kind:routingNet.labels[x.indexOf(m)],confidence:+(1/x.reduce((a,v)=>a+Math.exp(v-m),0)).toFixed(3)}
}
function compact(lines,raster){
 const kept=[]
 for(const [color,a,b,t] of lines.slice().sort((x,y)=>norm(y[1],y[2])-norm(x[1],x[2]))){
  if(norm(a,b)<2.7*t)continue
  let redundant=false
  for(const o of kept){
   if(o.color!==color)continue
   const v=sub(o.b,o.a),l=norm(o.a,o.b),u=v.map(n=>n/l)
   const gap=p=>Math.abs(cross(u,sub(p,o.a)))
   const q=p=>(p[0]-o.a[0])*u[0]+(p[1]-o.a[1])*u[1]
   if(Math.max(gap(a),gap(b))>Math.max(t,o.t)*.65)continue
   const lo=Math.min(q(a),q(b)),hi=Math.max(q(a),q(b))
   if(Math.max(lo-l,-hi)>Math.max(t,o.t)*2)continue
   o.b=at(o.a,u,Math.max(l,hi));o.a=at(o.a,u,Math.min(0,lo))
   redundant=true;break
  }
  if(!redundant)kept.push({color,a:a.slice(),b:b.slice(),t,cuts:[]})
 }
 return kept
}
export function inferLinks(lines,raster){
 const seg=compact(lines,raster),review=[],used=[]
 const pair=(a,b)=>{
  if(a.color!==b.color)return
  const u=sub(a.b,a.a),v=sub(b.b,b.a),det=cross(u,v)
  if(!det)return
  const w=sub(b.a,a.a),s=cross(w,v)/det,t=cross(w,u)/det
  const L=norm(a.a,a.b),M=norm(b.a,b.b),width=Math.max(2.5,Math.min(a.t,b.t))
  const da=Math.min(s,1-s)*L,db=Math.min(t,1-t)*M
  const tol=width*2.15
  if(Math.min(da,db)<-tol)return
  const p=at(a.a,u,s)
  const guess=predictJoint(raster,p,width,a.color)
  const decision={pixel:p.map(Math.round),color:a.color,...guess}
  if(Math.min(da,db)>tol||guess.kind==='cross'){
   review.push({...decision,reason:'Cruce sin evidencia de derivación'});return
  }
  const ends=da<=tol&&db<=tol
  if(guess.confidence<.63||!['branch','elbow'].includes(guess.kind)||!ends&&guess.kind!=='branch'){
   review.push({...decision,reason:'Símbolo o extremo ambiguo'});return
  }
  for(const [e,param,d] of [[a,s,da],[b,t,db]]){
   if(d<=tol)e[param<.5?'a':'b']=p
   else e.cuts.push(p)
  }
  used.push(decision)
 }
 for(let i=0;i<seg.length;i++)for(let j=i+1;j<seg.length;j++)pair(seg[i],seg[j])
 const runs=[]
 for(const o of seg){
  const points=[o.a,...o.cuts.sort((p,q)=>norm(o.a,p)-norm(o.a,q)),o.b]
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   if(norm(a,b)>Math.max(2,o.t*.7))runs.push([o.color,a,b])
  }
 }
 return {runs,review,used}
}
export function buildImageNetwork(d,source,raster,point){
 const graph=inferLinks(source.networks,raster)
 const nodes=new Map()
 for(const [color,p,q] of graph.runs){
  const [,mat,system,axis]=colors[color]
  d.colors[system]=mat
  // Size is the editable project family default. Graphic line width has no engineering meaning.
  const a=point(p),b=point(q)
  if(norm(a,b)<.06)continue
  const pipe=make('pipe',0,{a,b,system,type:system+' · diámetro pendiente',mat:system,surveyColour:color,
   surveyPending:['sistema','diámetro','elevación','pendiente'],notes:'Trazado de referencia. Sección y elevación provisionales.'})
  pipe.h=pipe.w;pipe.off=axis-pipe.h/2
  add(d,pipe)
  for(const [start,end] of [[a,b],[b,a]]){
   const key=color+'|'+start.join(',')
   if(!nodes.has(key))nodes.set(key,{a:start,color,system,axis,ports:[]})
   const n=nodes.get(key)
   n.ports.push({id:pipe.id,d:pipe.w,axis:sub(end,start).map(v=>v/norm(start,end)),arm:Math.min(pipe.w*.95,norm(start,end)*.4)})
  }
 }
 for(const {a,system,axis,ports,color} of nodes.values()){
  if(ports.length<2)continue
  const w=Math.max(...ports.map(p=>p.d))
  const angle=ports.length===2?Math.acos(Math.max(-1,Math.min(1,-ports[0].axis.reduce((s,n,i)=>s+n*ports[1].axis[i],0))))*180/Math.PI:0
  if(ports.length===2&&angle<1)continue
  const type=ports.length===2?'Codo '+Math.round(angle)+'°':ports.length===3?'Derivación en T':'Unión múltiple'
  add(d,make('fitting',0,{a,system,type:type+' · '+system,mat:system,off:axis-w/2,h:w,w,elbow:ports.length===2,routePorts:ports,surveyColour:color,surveyPending:['pieza','diámetro','elevación']}))
 }
 const con=connections(d)
 const items=d.items.filter(i=>i.surveyColour)
 const fittings=items.filter(e=>e.k==='fitting')
 const invalid=fittings.filter(e=>e.routePorts.some(p=>!con.edges.get(e.id)?.has(p.id)))
 if(invalid.length)throw Error('Conexión MEP incompleta. Revisa las elevaciones.')
 d.survey.network={model:'ai-routing-weights',...graph,runs:undefined,pipes:items.length-fittings.length,fittings:fittings.length,ports:fittings.reduce((s,e)=>s+e.routePorts.length,0),
  systems:con.nets.filter(n=>n.ids.some(id=>items.some(e=>e.id===id))).map(n=>({name:n.name,open:n.open,length:n.length}))}
 return d.survey.network
}
