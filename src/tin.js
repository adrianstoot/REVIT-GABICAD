// Plan coordinates in metres [X,Z,elevation]. Heights are relative to the selected level.
import Delaunator from 'delaunator'
const cross=([x,z],[a,b],[c,d])=>(a-x)*(d-z)-(b-z)*(c-x)
function clip(poly,distance){
 const out=[]
 if(!poly.length)return out
 let a=poly.at(-1),u=distance(a)
 for(const b of poly){
  const v=distance(b)
  if(u*v<0)out.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)))
  if(v>=0)out.push(b)
  a=b;u=v
 }
 return out
}
function area(poly){
 let s=0
 for(let j=2;j<poly.length;j++)s+=cross(poly[0],poly[j-1],poly[j])/2
 return s
}
function intersect(poly,ring){
 for(let j=0;j<ring.length&&poly.length;j++)poly=clip(poly,p=>cross(ring[j],ring[(j+1)%ring.length],p))
 return poly
}
function integrate(poly,z){
 let s=0
 for(let j=2;j<poly.length;j++){
  const a=poly[0],b=poly[j-1],c=poly[j]
  s+=Math.abs(cross(a,b,c))*Math.abs((a[2]-z)+(b[2]-z)+(c[2]-z))/6
 }
 return s
}
export function terrainTIN(points){
 if(!Array.isArray(points)||points.length<3||points.length>250000||points.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)))throw Error('Se requieren ternas X, Z y cota en metros.')
 const seen=new Set()
 for(const [x,z] of points){
  const key=x+','+z
  if(seen.has(key))throw Error('Hay dos puntos en la misma vertical. Revisa las cotas.')
  seen.add(key)
 }
 const {triangles,hull}=Delaunator.from(points)
 if(!triangles.length||new Set(triangles).size!==points.length)throw Error('Triangulación degenerada. Revisa la alineación o proximidad de los vértices.')
 const faces=[]
 for(let i=0;i<triangles.length;i+=3){
  const p=[triangles[i],triangles[i+1],triangles[i+2]].map(n=>points[n])
  if(cross(...p)<0)p.reverse()
  faces.push(p)
 }
 const boundary=Array.from(hull,j=>points[j])
 if(area(boundary)<0)boundary.reverse()
 return {faces,boundary,area:area(boundary),min:points.reduce((s,p)=>Math.min(s,p[2]),Infinity),max:points.reduce((s,p)=>Math.max(s,p[2]),-Infinity)}
}
export function earthworks(tin,grades=[]){
 const regions=[]
 let cut=0,fill=0
 for(const {footprint,elevation,mode='grade'} of grades){
  if(!Number.isFinite(elevation)||!['grade','excavate'].includes(mode))throw Error('Cota o modo de explanación no válidos.')
  const r=(footprint||tin.boundary).map(p=>p.slice(0,2))
  if(r.length>2&&r[0].every((v,i)=>v===r.at(-1)[i]))r.pop()
  if(area(r)<0)r.reverse()
  if(r.length<3||!r.every(p=>p.length===2&&p.every(Number.isFinite))||area(r)<1e-6||r.some((p,i)=>r.some(q=>cross(p,r[(i+1)%r.length],q)<-1e-8)))throw Error('El perímetro de intervención debe ser un polígono convexo ordenado.')
  const ring=intersect(r,tin.boundary)
  if(area(ring)<1e-6)throw Error('La plataforma queda fuera del terreno.')
  if(regions.some(a=>area(intersect(ring,a.ring))>1e-7))throw Error('Las áreas se solapan. Edita la plataforma previa para evitar una doble contabilización.')
  let removed=0,added=0
  for(const tri of tin.faces){
   const poly=intersect(tri,ring)
   removed+=integrate(clip(poly,p=>p[2]-elevation),elevation)
   if(mode==='grade')added+=integrate(clip(poly,p=>elevation-p[2]),elevation)
  }
  cut+=removed;fill+=added
  const clean=ring.filter((p,i)=>Math.hypot(p[0]-ring[(i+1)%ring.length][0],p[1]-ring[(i+1)%ring.length][1])>1e-7)
  regions.push({ring:clean,elevation,mode,cut:removed,fill:added,area:area(clean)})
 }
 return {cut,fill,net:Math.abs(fill-cut)<1e-10?0:fill-cut,regions}
}
export function tinVolume(tin,base){
 if(!Number.isFinite(base)||base>=tin.min-1e-6)throw Error('La base del sólido debe quedar bajo todos los vértices.')
 return tin.faces.reduce((s,tri)=>s+integrate(tri,base),0)
}
export function contours(tin,step,regions=[]){
 if(!(step>0)||!Number.isFinite(step)||(tin.max-tin.min)/step>2000)throw Error('Equidistancia de curvas no válida.')
 const result=[]
 for(const tri of tin.faces){
  const h=tri.map(p=>p[2])
  for(let k=Math.ceil(Math.min(...h)/step);k*step<Math.max(...h);k++){
   const height=k*step,p=[]
   for(let j=0;j<3;j++){
    const a=tri[j],b=tri[(j+1)%3]
    if((a[2]>height)===(b[2]>height))continue
    const t=(height-a[2])/(b[2]-a[2])
    p.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
   }
   if(p.length!==2)continue
   let segments=[p]
   for(const {ring,elevation,mode} of regions){
    if(mode==='excavate'&&height<=elevation)continue
    segments=segments.flatMap(([a,b])=>{
     let lo=0,hi=1
     for(let j=0;j<ring.length;j++){
      const u=ring[j],v=ring[(j+1)%ring.length],s=cross(u,v,a),t=cross(u,v,b)
      if(s<0&&t<0)return [[a,b]]
      if(s<0)lo=Math.max(lo,s/(s-t))
      if(t<0)hi=Math.min(hi,s/(s-t))
     }
     if(hi<=lo)return [[a,b]]
     const mix=t=>a.map((v,i)=>v+t*(b[i]-v))
     return [...(lo?[[a,mix(lo)]]:[]),...(hi<1?[[mix(hi),b]]:[])]
    })
   }
   for(const [a,b] of segments)if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-7)result.push({a,b,height})
  }
 }
 return result
}
