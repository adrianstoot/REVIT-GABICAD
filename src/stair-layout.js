// Shared by plan, rendering, placement, slab cuts and clearance checks.
export function stepCount(e){
 const requested=(e.fitFlight&&Number.isSafeInteger(e.riserCount)&&e.riserCount)||Math.ceil(e.h/.175)
 const n=Math.max(4,Math.min(120,requested))
 return e.stairShape==='En U'?n+n%2:n
}
export function stairPolygon(e){
 const dx=e.b[0]-e.a[0],dz=e.b[1]-e.a[1],L=Math.hypot(dx,dz),w=e.w
 const sign=e.stairTurn==='Izquierda'?-1:1
 const p=(u,v)=>[e.a[0]+(u*dx-sign*v*dz)/L,e.a[1]+(u*dz+sign*v*dx)/L]
 if(e.stairShape==='Caracol'){
  const r=Math.max(.85,w)+.025
  return Array.from({length:48},(_,i)=>p(L/2+r*Math.cos(i*Math.PI/24),r*Math.sin(i*Math.PI/24)))
 }
 if(e.stairShape==='En L'){
  const n=stepCount(e),a=Math.floor(n/2),run=(L-w)*(n-a)/a
  return [p(0,-w/2),p(L,-w/2),p(L,w/2+run),p(L-w,w/2+run),p(L-w,w/2),p(0,w/2)]
 }
 const limit=e.stairShape==='En U'?1.5*w+.20:w/2
 return [p(0,-w/2),p(L,-w/2),p(L,limit),p(0,limit)]
}
export function flightBounds(e){
 if(!e.b||!['En U','Recta'].includes(e.stairShape||'Recta')||e.curve||e.off!==0)throw Error('Selecciona una escalera recta o en U apoyada en su nivel.')
 const dx=Math.abs(e.b[0]-e.a[0]),dz=Math.abs(e.b[1]-e.a[1])
 if(Math.min(dx,dz)>1e-7)throw Error('El hueco automático requiere una escalera paralela a los ejes.')
 if(Math.max(dx,dz)<(e.stairShape==='En U'?e.w+.8:1))throw Error('Longitud de tramo insuficiente.')
 const p=stairPolygon(e),x=p.map(t=>t[0]),z=p.map(t=>t[1])
 return {a:[Math.min(...x),Math.min(...z)],b:[Math.max(...x),Math.max(...z)]}
}
const common=['stairShape','stairStringer','stairTurn','stairBalusters','w','mat','type']
export function updateFlights(d){
 const linked=d.items.filter(i=>i.stairRoot!=null)
 if(!linked.length)return
 const byId=new Map(d.items.map(e=>[e.id,e]))
 for(const e of linked){
  const root=byId.get(e.stairRoot)
  if(root?.k!=='stairs'||root.stairRoot!==root.id||!['shaft','stairs'].includes(e.k))throw Error('Falta la escalera principal. Desvincula los niveles antes de suprimirla.')
  if(e.k==='stairs'){
   if(e!==root){
    for(const k of common)e[k]=root[k]
    e.a=[...root.a];e.b=[...root.b]
   }
   if(e.off!==0||e.topLevel!==e.l+1||e.h<.5)throw Error('Los tramos deben unir niveles consecutivos.')
   e.fitFlight=false
  }
  if(e.k==='shaft'){
   const flight=byId.get(e.stairFlight)
   if(flight?.k!=='stairs'||flight.stairRoot!==root.id||flight.topLevel!==e.l)throw Error('No se puede separar el hueco de su tramo.')
   const slab=byId.get(e.stairSlab)
   if(slab?.k!=='floor'||slab.occt||slab.poly?.length||Math.abs(d.levels[slab.l].y+slab.off+slab.h-d.levels[e.l].y)>.005)throw Error('El forjado de llegada ya no coincide con su nivel.')
   Object.assign(e,flightBounds(root),{off:-slab.h-.001,h:slab.h+.002})
   if(e.a.some((v,i)=>v<Math.min(slab.a[i],slab.b[i])-.001||e.b[i]>Math.max(slab.a[i],slab.b[i])+.001))throw Error('El hueco sale del forjado de llegada.')
  }
 }
}

