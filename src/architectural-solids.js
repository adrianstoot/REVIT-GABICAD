// Plan coordinates in metres, local to the midpoint of the host. Heights are vertical.
const area=p=>Math.abs(p.reduce((acc,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return acc+x*v-z*u},0))/2
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function clip(points,signedDistance){
 const out=[]
 const push=p=>{if(!out.length||dist(p,out.at(-1))>1e-8)out.push(p)}
 for(let i=0;i<points.length;i++){
  const p=points[i],q=points[(i+1)%points.length],a=signedDistance(p),b=signedDistance(q)
  if(a>=-1e-9)push(p)
  if(a*b<0&&Math.abs(a)>1e-9&&Math.abs(b)>1e-9)push(p.map((v,j)=>v+(q[j]-v)*a/(a-b)))
 }
 if(out.length>1&&dist(out[0],out.at(-1))<1e-8)out.pop()
 return out
}
function checkedRing(points){
 if(!Array.isArray(points)||points.length<3||points.length>40||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Traza un perímetro convexo de 3 a 40 vértices.')
 const sides=points.map(([x,z],i)=>{
  const [u,v]=points[(i+1)%points.length]
  if(Math.hypot(u-x,v-z)<.001)throw Error('Vértices de cubierta repetidos.')
  return ([a,b])=>(u-x)*(b-z)-(v-z)*(a-x)
 })
 const orient=Math.sign(sides[0](points[2]))
 if(!orient||sides.some((fn,i)=>points.some((p,j)=>j!==i&&j!==(i+1)%points.length&&orient*fn(p)<1e-8)))throw Error('Contorno no convexo o cruzado.')
 return sides.map(fn=>p=>orient*fn(p))
}
function overlap(p,borders){return borders.reduce((a,f)=>clip(a,f),p)}
export function roofEnvelope(ring,percent,holes=[],thickness=.25){
 const checks=checkedRing(ring)
 if(!Array.isArray(percent)||percent.length!==ring.length||percent.some(n=>!Number.isFinite(n)||n<0||n>500)||percent.every(n=>n===0))throw Error('Define una pendiente por borde en porcentaje, con al menos un faldón.')
 if(!Array.isArray(holes)||holes.length>30||!Number.isFinite(thickness)||thickness<.001)throw Error('Espesor o recortes inválidos.')
 const planes=[]
 for(const [i,p] of ring.entries())if(percent[i]>0){
  const slope=percent[i]/100,run=dist(p,ring[(i+1)%ring.length])
  planes.push({edge:i,slope,y:q=>checks[i](q)*slope/run})
 }
 const cuts=[]
 for(const hole of holes){
  const test=checkedRing(hole)
  if(hole.some(p=>checks.some(fn=>fn(p)<.00001)))throw Error('El hueco de buhardilla debe quedar dentro de la cubierta.')
  if(cuts.some(c=>area(overlap(hole,c))>1e-8))throw Error('Hay huecos de cubierta solapados.')
  cuts.push(test)
 }
 const facets=[]
 let projected=0,surface=0,rise=0
 for(const plane of planes){
  let cell=ring
  for(const other of planes)if(plane!==other)cell=clip(cell,p=>other.y(p)-plane.y(p))
  if(area(cell)<1e-8)continue
  const net=area(cell)-cuts.reduce((s,test)=>s+area(overlap(cell,test)),0)
  const top=cell.map(p=>[...p,plane.y(p)+thickness])
  rise=Math.max(rise,...top.map(p=>p[2]-thickness))
  facets.push({edge:plane.edge,top,projected:net,surface:net*Math.hypot(1,plane.slope)})
  projected+=net;surface+=facets.at(-1).surface
 }
 if(Math.abs(projected+holes.reduce((v,p)=>v+area(p),0)-area(ring))>1e-6||projected<=0)throw Error('Los faldones no cierran el área en planta.')
 return {facets,projected,surface,rise,gross:area(ring)*thickness,volume:projected*thickness}
}
export function architecturalRecipe(d,e,args){
 if(e.curve||e.faceShell||e.bars||e.cutBy?.length||e.slantedDeg||e.topoPoints||e.occt&&e.occt.recipe?.op!==args.op)throw Error('El elemento contiene otra geometría. Restablece el sólido antes de continuar.')
 if(args.op==='pitch'){
  if(e.k!=='roof'||!e.b)throw Error('Selecciona una cubierta.')
  const [x,z]=e.a.map((n,i)=>(n+e.b[i])/2)
  const u=Math.abs(e.b[0]-x),v=Math.abs(e.b[1]-z)
  const ring=e.poly?e.poly.map(([a,b])=>[a-x,b-z]):[[-u,-v],[u,-v],[u,v],[-u,v]]
  const {percent,holes=[]}=args
  const m=roofEnvelope(ring,percent,holes,e.h)
  return {recipe:{op:'pitch',ring,percent,holes,thickness:e.h},patch:{...(e.type==='Cubierta plana'?{type:'Cubierta multipendiente'}:{}),roofRise:m.rise,roofStyle:'Multipendiente',roofSlope:undefined}}
 }
 if(args.op==='stack'){
  if(e.k!=='wall'||!e.b)throw Error('Selecciona un muro recto.')
  const L=dist(e.a,e.b),rows=args.bands
  if(!Array.isArray(rows)||rows.length<2||rows.length>24)throw Error('Define entre 2 y 24 tramos de muro.')
  let H=0
  for(const [i,row] of rows.entries()){
   if(!Array.isArray(row)||row.length!==3||!row.every(Number.isFinite)||row[0]<.01||row[1]<.005||row[1]>5)throw Error('Indica altura, espesor y desplazamiento de cada tramo.')
   if(i&&Math.abs(rows[i-1][2]-row[2])>=(rows[i-1][1]+row[1])/2-.0001)throw Error('Dos tramos de muro no se apoyan entre sí.')
   H+=row[0]
  }
  if(Math.abs(e.h-H)>.00001)throw Error('La suma de las alturas debe ser '+e.h+' m.')
  const openings=d.items.filter(o=>o.host===e.id).map(o=>[o.t-L/2,o.w,o.off,o.h])
  return {recipe:{op:'stack',length:L,bands:rows,openings},patch:{stackWidth:Math.max(...rows.map(([,w,n])=>w+2*Math.abs(n)))}}
 }
 throw Error('Operación arquitectónica desconocida.')
}


export function soffitOffset(roof,wx,wz){
 const r=roof.occt?.recipe
 if(r?.op!=='pitch')return 0
 const p=[wx-(roof.a[0]+roof.b[0])/2,wz-(roof.a[1]+roof.b[1])/2]
 const sides=checkedRing(r.ring)
 return Math.max(0,Math.min(...sides.map((fn,i)=>r.percent[i]?fn(p)*r.percent[i]/100/dist(r.ring[i],r.ring[(i+1)%r.ring.length]):Infinity)))
}
// Partition the top band into convex cells under individual pitches. Use the actual wall
// faces, not a sampled line along the centre. Roof openings cannot be silently bridged.
export function attachedProfile(d,e,roof){
 const r=roof?.occt?.recipe
 if(e?.k!=='wall'||e.pin||e.curve||e.faceShell||e.bars||e.slant||e.slantedDeg||e.cutBy?.length||e.occt&&!['stack','abut'].includes(e.occt.recipe?.op)||r?.op!=='pitch')throw Error('Selecciona un muro recto editable y una cubierta multipendiente OCCT.')
 const L=dist(e.a,e.b),u=e.b.map((v,i)=>(v-e.a[i])/L),mid=e.a.map((v,i)=>(v+e.b[i])/2),center=roof.a.map((v,i)=>(v+roof.b[i])/2)
 const local=([x,z])=>[(x+center[0]-mid[0])*u[0]+(z+center[1]-mid[1])*u[1],(z+center[1]-mid[1])*u[0]-(x+center[0]-mid[0])*u[1]]
 const yBase=d.levels[roof.l].y+roof.off-d.levels[e.l].y-e.off
 const bands=e.occt?.recipe.bands||[[e.h,e.w,0]],bottom=bands.slice(0,-1).reduce((a,p)=>a+p[0],0)
 const [,w,z]=bands.at(-1),cuts=checkedRing([[-L/2,z-w/2],[L/2,z-w/2],[L/2,z+w/2],[-L/2,z+w/2]])
 const areaUnder=area(overlap(r.ring.map(local),cuts))
 if(Math.abs(areaUnder-L*w)>1e-6)throw Error('La cubierta no cubre todo el espesor de #'+e.id)
 for(const hole of r.holes)if(area(overlap(hole.map(local),cuts))>1e-7)throw Error('La buhardilla invade el muro #'+e.id)
 const parts=[]
 let expected=0
 for(const f of roof.occt.facets){
  const poly=overlap(f.top.map(local),cuts)
  if(area(poly)<1e-9)continue
  const top=poly.map(([x,z])=>[x,z,yBase+soffitOffset(roof,mid[0]+u[0]*x-u[1]*z,mid[1]+u[1]*x+u[0]*z)])
  if(top.some(p=>p[2]<bottom+.005))throw Error('La última banda no cabe bajo la cubierta.')
  for(let i=2;i<top.length;i++){
   const triangle=[top[0],top[i-1],top[i]]
   expected+=area(triangle)*triangle.reduce((s,p)=>s+p[2]-bottom,0)/3
  }
  parts.push(top)
 }
 const openings=d.items.filter(o=>o.host===e.id).map(o=>[o.t-L/2,o.w,o.off,o.h])
 if(openings.some(([,width,base,h])=>base+h>yBase+.0001))throw Error('Revisa los huecos por encima del alero antes de enlazar.')
 const lowerGross=bands.slice(0,-1).reduce((s,[h,dep])=>s+h*dep*L,0)
 const gross=expected+lowerGross
 const measure=(s,[,width,lo,h])=>s+width*h
 return {op:'abut',bands,length:L,bottom,parts,openings,gross,surface:L*bottom+expected/w-openings.reduce(measure,0)}
}

