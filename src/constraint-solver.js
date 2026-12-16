// Orthogonal row projection. Solve A·Δ=b−A·x with minimum displacement,
// retaining independent constraints and the IDs of inconsistent equations.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const subtract=(a,b,k)=>{for(let i=0;i<a.length;i++)a[i]-=k*b[i]}
const epsilon=1e-9
export function solveConstraints(planes,locks,dims={}){
 if(!Array.isArray(planes)||!planes.length||planes.length>96||!Array.isArray(locks)||locks.length>256)throw Error('Número de referencias o restricciones no válido.')
 const idx=new Map(),origins=new Set(),rows=[],ids=new Set()
 const x=planes.map((p,i)=>{
  if(!/^[A-Za-z_]\w{0,62}$/.test(p.id)||idx.has(p.id)||!['x','y','z'].includes(p.axis)||!Number.isFinite(p.pos))throw Error('Plano de referencia incorrecto o duplicado · '+p.id)
  idx.set(p.id,i)
  if(p.strength&&!['Strong','Weak','Origin'].includes(p.strength))throw Error('Referencia no reconocida · '+p.id)
  if(p.strength==='Origin'){
   if(origins.has(p.axis))throw Error('Dos orígenes para el eje '+p.axis)
   origins.add(p.axis)
   if(p.pinned&&Math.abs(p.pos)>epsilon)throw Error('Un origen fijado debe coincidir con cero · '+p.id)
  }
  return p.pos
 })
 function equation(id,keys,coeffs,rhs){
  if(!Number.isFinite(rhs)||keys.some(k=>!idx.has(k))||new Set(keys).size!==keys.length)throw Error('Referencia o cota inválida · '+id)
  const axes=new Set(keys.map(k=>planes[idx.get(k)].axis))
  if(axes.size!==1)throw Error('La cota requiere planos paralelos · '+id)
  const a=new Float64Array(x.length)
  keys.forEach((k,i)=>a[idx.get(k)]=coeffs[i])
  rows.push({id,a,rhs})
 }
 for(const p of planes)if(p.pinned||p.strength==='Origin')equation('PIN '+p.id,[p.id],[1],p.strength==='Origin'?0:p.pos)
 for(const [i,c] of locks.entries()){
  const id=c.id||'C'+(i+1)
  if(ids.has(id))throw Error('Cota duplicada · '+id)
  ids.add(id)
  if(c.locked===false)continue
  if(c.kind==='DIM'){
   const v=c.param?dims[c.param]:c.value
   if(v==null||v==='')throw Error('Falta el valor de '+(c.param||id))
   equation(id,[c.planeA,c.planeB],[-1,1],Number(v))
  }else if(c.kind==='EQ'&&Array.isArray(c.planes)&&c.planes.length>=3&&c.planes.length<=planes.length&&new Set(c.planes).size===c.planes.length){
   for(let j=2;j<c.planes.length;j++)equation(id,c.planes.slice(j-2,j+1),[1,-2,1],0)
  }else throw Error('Restricción no reconocida · '+id)
 }
 const orth=[],conflicts=new Set(),redundant=new Set()
 for(const {a,rhs,id} of rows){
  const v=a.slice()
  let b=rhs-dot(a,x)
  const used=new Set()
  for(let pass=0;pass<2;pass++){
   for(const q of orth){
    const c=dot(v,q.unit)
    if(Math.abs(c)>1e-13){
     subtract(v,q.unit,c);b-=q.move*c
     for(const source of q.used)used.add(source)
    }
   }
  }
  const n=Math.sqrt(dot(v,v))
  if(n<1e-11){
   if(Math.abs(b)>epsilon){conflicts.add(id);for(const source of used)conflicts.add(source)}
   else redundant.add(id)
  }else{
   used.add(id)
   orth.push({unit:v.map(t=>t/n),move:b/n,used})
  }
 }
 const y=[...x]
 for(const q of orth)subtract(y,q.unit,-q.move)
 const residual=rows.reduce((s,r)=>Math.max(s,Math.abs(dot(r.a,y)-r.rhs)),0)
 if(!Number.isFinite(residual)||!y.every(Number.isFinite))throw Error('Las cotas producen una solución no finita.')
 return {planes:planes.map((p,i)=>({...p,pos:+y[i].toFixed(12)})),residual,rank:orth.length,dof:x.length-orth.length,conflicts:[...conflicts],redundant:[...redundant],converged:conflicts.size===0&&residual<=epsilon,iterations:1,constraintsCount:locks.filter(c=>c.locked!==false).length}
}
export const referencePlanes=()=>[
 ['refCenterLR','Centro (Izq./Der.)','x',0,true],['refLeft','Izquierda','x',-.8],['refRight','Derecha','x',.8],
 ['refCenterFB','Centro (Front./Post.)','z',0,true],['refFront','Frontal','z',.375],['refBack','Posterior','z',-.375],
 ['refBase','Nivel de referencia','y',0,true],['refTop','Plano superior','y',.78]
].map(([id,name,axis,pos,pinned=false])=>({id,name,axis,pos,pinned,strength:pinned?'Origin':'Strong'}))
export const dimensionLocks=()=>[
 {id:'c_eqX',kind:'EQ',planes:['refLeft','refCenterLR','refRight'],locked:true},
 {id:'c_dimW',kind:'DIM',planeA:'refLeft',planeB:'refRight',param:'W',locked:true},
 {id:'c_eqZ',kind:'EQ',planes:['refBack','refCenterFB','refFront'],locked:true},
 {id:'c_dimD',kind:'DIM',planeA:'refBack',planeB:'refFront',param:'D',locked:true},
 {id:'c_dimH',kind:'DIM',planeA:'refBase',planeB:'refTop',param:'H',locked:true}
]
