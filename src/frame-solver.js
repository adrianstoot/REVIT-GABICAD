// Static small-displacement, prismatic 3D Euler–Bernoulli frames. SI (m, kN, kN m).
// Global XYZ, Z up. DOFs [u,v,w,rx,ry,rz] per node, positive rotations right-handed.
// Self-contained so the exact same kernel can be run in a Web Worker and in Node.
export function solveFrame(frame){
 const {nodes,members,loads=[],factors={}}=frame
 if(!nodes?.length||!members?.length)throw Error('Faltan nudos o barras en el modelo analítico.')
 if(nodes.length>8000||members.length>20000)throw Error('Submodelo superior a 8 000 nudos o 20 000 barras.')
 const N=nodes.length*6,ids=new Map(),bars=new Map()
 const K=Array.from({length:N},()=>new Map()),F=new Float64Array(N),locked=new Uint8Array(N),springs=new Float64Array(N)
 const sum=(m,k,x)=>m.set(k,(m.get(k)||0)+x)
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
 const sub=(a,b)=>a.map((v,i)=>v-b[i])
 const scale=(v,s)=>v.map(x=>s*x)
 const unit=v=>{const n=Math.hypot(...v);if(!(n>1e-10))throw Error('Dirección de barra o eje de referencia degenerado.');return scale(v,1/n)}
 const check=(v,n)=>{if(!Array.isArray(v)||v.length!==n||!v.every(Number.isFinite))throw Error('Se esperaban '+n+' componentes numéricas finitas.');return v}
 const mat=n=>Array.from({length:n},()=>new Float64Array(n))
 const global=(R,x)=>[0,1,2].map(j=>x[0]*R[0][j]+x[1]*R[1][j]+x[2]*R[2][j])
 const local=(R,x)=>R.map(r=>dot(r,x))
 const idx=id=>{if(!ids.has(id))throw Error('Nudo inexistente '+id);return ids.get(id)}
 nodes.forEach((nd,i)=>{
  if(nd.id==null||ids.has(nd.id))throw Error('Identificador de nudo ausente o repetido.')
  ids.set(nd.id,i)
  check(nd.xyz,3)
  if(nd.fixed&&(!Array.isArray(nd.fixed)||nd.fixed.length!==6||!nd.fixed.every(x=>typeof x==='boolean'||x===0||x===1)))throw Error('El apoyo requiere seis restricciones.')
  if(nd.spring)check(nd.spring,6)
  for(let j=0;j<6;j++){
   const k=i*6+j
   if(nd.fixed?.[j])locked[k]=1
   springs[k]=nd.spring?.[j]??0
   if(springs[k]<0)throw Error('Resorte con rigidez negativa.')
   if(springs[k])K[k].set(k,springs[k])
  }
 })
 for(const m of members){
  if(m.id==null||bars.has(m.id))throw Error('Identificador de barra ausente o repetido.')
  const a=idx(m.a),b=idx(m.b),{E,G,A,J,Iy,Iz}=m
  if(![E,G,A,J,Iy,Iz].every(x=>Number.isFinite(x)&&x>0))throw Error('Revisa E, G, A, J, Iy e Iz de la barra #'+m.id)
  const vec=sub(nodes[b].xyz,nodes[a].xyz),L=Math.hypot(...vec)
  if(L<1e-5)throw Error('Longitud nula en barra #'+m.id)
  const X=unit(vec),ref=m.up?check(m.up,3):Math.abs(X[2])>.999999?[1,0,0]:[0,0,1]
  const Y=unit(cross(ref,X)),Z=cross(X,Y),R=[X,Y,Z]
  const dofs=Array.from({length:12},(_,i)=>(i<6?a:b)*6+i%6),k=mat(12)
  function block(indices,values,factor){
   indices.forEach((u,i)=>indices.forEach((v,j)=>{k[u][v]+=values[i][j]*factor}))
  }
  block([0,6],[[1,-1],[-1,1]],E*A/L)
  block([3,9],[[1,-1],[-1,1]],G*J/L)
  for(const s of [1,-1]){
   const h=s*6*L,r=L*L
   block(s===1?[1,5,7,11]:[2,4,8,10],
    [[12,h,-12,h],[h,4*r,-h,2*r],[-12,-h,12,-h],[h,2*r,-h,4*r]],E*(s===1?Iz:Iy)/L**3)
  }
  for(let i=0;i<12;i++)for(let j=i;j<12;j++){
   let x=0
   for(let p=0;p<3;p++)for(let q=0;q<3;q++)x+=R[p][i%3]*k[i-i%3+p][j-j%3+q]*R[q][j%3]
   if(!x)continue
   sum(K[dofs[i]],dofs[j],x)
   if(i!==j)sum(K[dofs[j]],dofs[i],x)
  }
  bars.set(m.id,{m,L,R,k,dofs,origin:nodes[a].xyz,fa:new Float64Array(12),q0:[0,0,0],q1:[0,0,0]})
 }
 for(const ld of loads){
  const factor=Object.hasOwn(factors,ld.case)?factors[ld.case]:1
  if(!Number.isFinite(factor))throw Error('Factor no válido.')
  if(ld.node!=null){
   const i=idx(ld.node)
   if(ld.member!=null)throw Error('Carga con dos destinos.')
   check(ld.vector,6).forEach((v,j)=>{F[i*6+j]+=v*factor})
  }else{
   const bar=bars.get(ld.member)
   if(!bar)throw Error('Carga sin barra de destino.')
   const {R,q0,q1}=bar
   for(const [w,q] of [[ld.vector,q0],[ld.end??ld.vector,q1]]){
    const value=local(R,check(w,3))
    value.forEach((v,i)=>{q[i]+=v*factor})
   }
  }
 }
 for(const {q0,q1,L,R,fa,dofs} of bars.values()){
  // Equivalent nodal forces for a linear load, exact integral of Hermite shape functions.
  fa[0]=L*(2*q0[0]+q1[0])/6;fa[6]=L*(q0[0]+2*q1[0])/6
  for(const j of [1,2]){
   const p=q0[j],q=q1[j],s=j===1?1:-1
   fa[j]=L*(7*p+3*q)/20;fa[j+6]=L*(3*p+7*q)/20
   fa[6-j]=s*L*L*(3*p+2*q)/60;fa[12-j]=-s*L*L*(2*p+3*q)/60
  }
  for(let i=0;i<12;i+=3)global(R,fa.slice(i,i+3)).forEach((v,j)=>{F[dofs[i+j]]+=v})
 }
 // Symmetric diagonal scaling and sparse LDLᵀ. Reject mechanisms; no artificial fixities.
 const free=[],diag=new Float64Array(N),U=new Float64Array(N),rhs=new Float64Array(N)
 const unstable=i=>{throw Error('Modelo inestable o mal condicionado. Revisa nudo '+nodes[Math.floor(i/6)].id+' · '+['X','Y','Z','Rx','Ry','Rz'][i%6]+'.')}
 for(let i=0;i<N;i++)if(!locked[i]){
  free.push(i);diag[i]=Math.sqrt(K[i].get(i)||0)
  if(!(diag[i]>0))unstable(i)
  rhs[i]=F[i]/diag[i]
 }
 const rows=Array.from({length:N},()=>new Map())
 for(const i of free)for(const [j,x] of K[i])if(j>=i&&!locked[j])rows[i].set(j,x/(diag[i]*diag[j]))
 let operations=0,minPivot=1
 for(const i of free){
  const pivot=rows[i].get(i)
  if(!(pivot>1e-11))unstable(i)
  minPivot=Math.min(minPivot,pivot)
  rows[i].delete(i)
  const right=[...rows[i]].sort(([a],[b])=>a-b)
  operations+=right.length**2
  if(operations>2e8)throw Error('Exceso de relleno en la matriz. Divide o reordena el modelo.')
  rhs[i]/=pivot
  for(let k=0;k<right.length;k++){
   const [j,v]=right[k],r=v/pivot
   rhs[j]-=v*rhs[i]
   rows[i].set(j,r)
   for(let p=k;p<right.length;p++)sum(rows[j],right[p][0],-r*right[p][1])
  }
 }
 for(let p=free.length-1;p>=0;p--){
  const i=free[p]
  U[i]=rhs[i]
  for(const [j,x] of rows[i])U[i]-=x*U[j]
 }
 for(const i of free)U[i]/=diag[i]
 const balance=[0,0,0,0,0,0]
 let residual=0,work=0,reference=1
 const solvedNodes=nodes.map((nd,i)=>{
  const u=Array.from(U.slice(6*i,6*i+6)),r=[],load=Array.from(F.slice(6*i,6*i+6))
  for(let j=0;j<6;j++){
   const k=i*6+j
   let x=-F[k]
   for(const [q,v] of K[k])x+=v*U[q]
   if(!locked[k])residual=Math.max(residual,Math.abs(x))
   reference=Math.max(reference,Math.abs(F[k]))
   r.push(locked[k]?x:-springs[k]*U[k])
   balance[j]+=load[j]+r[j];work+=load[j]*u[j]
  }
  const torque=cross(nd.xyz,load.slice(0,3).map((v,j)=>v+r[j]))
  for(let j=0;j<3;j++)balance[j+3]+=torque[j]
  return {id:nd.id,xyz:nd.xyz,u,reaction:r,load}
 })
 if(!Number.isFinite(work)||residual>reference*1e-6)throw Error('La solución no satisface el equilibrio nodal.')
 const results=[]
 for(const {m,L,k,fa,R,dofs,origin,q0,q1} of bars.values()){
  const u=[]
  for(let i=0;i<12;i+=3)u.push(...local(R,dofs.slice(i,i+3).map(j=>U[j])))
  const f=k.map((row,i)=>dot(row,u)-fa[i])
  const samples=[]
  for(let n=0;n<=32;n++){
   const t=n/32,x=L*t
   const force=q0.map((v,j)=>x*(v+(q1[j]-v)*t/2))
   const couple=q0.map((v,j)=>x*x*(v/2+(q1[j]-v)*t/6))
   const uv=[(1-t)*u[0]+t*u[6]+L**2*t*(1-t)*(q0[0]/2+(q1[0]-q0[0])*(1+t)/6)/(m.E*m.A)]
   for(const j of [1,2]){
    const s=j===1?1:-1
    const base=(1-t)**2*((1+2*t)*u[j]+s*x*u[6-j])+t*t*((3-2*t)*u[j+6]-s*(L-x)*u[12-j])
    const bubble=(L**4*t*t*(1-t)**2)*(5*q0[j]+(q1[j]-q0[j])*(2+t))/(120*m.E*(j===1?m.Iz:m.Iy))
    uv.push(base+bubble)
   }
   samples.push({x,xyz:origin.map((v,j)=>v+x*R[0][j]),u:global(R,uv),N:-f[0]-force[0],Vy:-f[1]-force[1],Vz:-f[2]-force[2],T:-f[3],My:-f[4]-x*f[2]-couple[2],Mz:-f[5]+x*f[1]+couple[1]})
  }
  results.push({id:m.id,L,axes:R,endForces:f,samples})
 }
 return {nodes:solvedNodes,members:results,residual,balance,energy:work/2,minPivot,freeDofs:free.length,dofs:N}
}
