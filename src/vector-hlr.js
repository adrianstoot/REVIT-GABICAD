// Orthographic hidden line removal. An edge and a triangle's plane have affine depths
// in the view. Clip their overlap in parameter space, then union only nearer intervals.
const tolerance=1e-6
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
const key=p=>p.map(x=>Math.round(x*1e6)).join(':')
function clip(poly,z,sign){
 const out=[]
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],a=sign*(p[2]-z),b=sign*(q[2]-z)
  if(a>=0)out.push(p)
  if((a<0)!==(b<0))out.push(mix(p,q,a/(a-b)))
 }
 return out
}
function bounds(pts){
 let x=Infinity,y=Infinity,x1=-Infinity,y1=-Infinity,z=Infinity
 for(const p of pts){x=Math.min(x,p[0]);y=Math.min(y,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);z=Math.min(z,p[2])}
 return {x,y,x1,y1,z}
}
// Separate oversized polygons from foliage and fittings before splitting by centre.
// Otherwise a floor or wall broadens a long path in the tree to the full elevation.
function tree(nodes){
 if(!nodes.length)return null
 let x=Infinity,y=Infinity,x1=-Infinity,y1=-Infinity,z=Infinity
 let cx=Infinity,cy=Infinity,dx=-Infinity,dy=-Infinity,nz=-Infinity
 for(const p of nodes){
  x=Math.min(x,p.x);y=Math.min(y,p.y);x1=Math.max(x1,p.x1);y1=Math.max(y1,p.y1);z=Math.min(z,p.z)
  const u=p.x+p.x1,v=p.y+p.y1
  cx=Math.min(cx,u);cy=Math.min(cy,v);dx=Math.max(dx,u);dy=Math.max(dy,v);nz=Math.max(nz,p.z)
 }
 if(nodes.length<=7)return {x,y,x1,y1,z,nodes}
 const left=[],right=[],big=[],splitZ=(nz-z)*1.6>Math.max(dx-cx,dy-cy)
 const horizontal=dx-cx>dy-cy,lim=(horizontal?cx+dx:cy+dy)*.5
 for(const p of nodes){
  if(nodes.length>120&&((p.x1-p.x)>(x1-x)*.47||(p.y1-p.y)>(y1-y)*.47))big.push(p)
  else if(splitZ?p.z<(nz+z)*.5:(horizontal?p.x+p.x1:p.y+p.y1)<lim)left.push(p)
  else right.push(p)
 }
 if(big.length&&big.length<nodes.length*.75){
  return {x,y,x1,y1,z,left:tree(big),right:tree(left.concat(right))}
 }
 if(big.length||Math.min(left.length,right.length)<nodes.length*.05){
  const half=nodes.length>>1
  return {x,y,x1,y1,z,left:tree(nodes.slice(0,half)),right:tree(nodes.slice(half))}
 }
 return {x,y,x1,y1,z,left:tree(left),right:tree(right)}
}
function hidden(a,b,poly){
 let lo=0,hi=1
 const trim=(v,w)=>{
  if(v<0&&w<0)return false
  if(v<0)lo=Math.max(lo,v/(v-w))
  if(w<0)hi=Math.min(hi,v/(v-w))
  return hi-lo>1e-10
 }
 for(let i=0;i<poly.pts.length;i++){
  const p=poly.pts[i],q=poly.pts[(i+1)%poly.pts.length]
  if(!trim(poly.sign*cross(p,q,a)+1e-10,poly.sign*cross(p,q,b)+1e-10))return
 }
 const diff=v=>v[2]-poly.depth(v)-tolerance
 if(trim(diff(a),diff(b)))return [lo,hi]
}
function normal(a,b,c){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
 const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u,l=Math.hypot(i,j,k)
 if(l>1e-12)return [i/l,j/l,k/l]
}
export function hlrScene(far,angle=28){
 const faces=[],edges=[],cos=Math.cos(angle*Math.PI/180)
 function mesh(info,points,index,occludes=true){
  const adj=new Map(),keys=points.map(key),n=index?.length??points.length
  for(let i=0;i<n;i+=3){
   const ia=index?index[i]:i,ib=index?index[i+1]:i+1,ic=index?index[i+2]:i+2
   const a=points[ia],b=points[ib],c=points[ic]
   if(Math.max(a[2],b[2],c[2])<=0||Math.min(a[2],b[2],c[2])>=far)continue
   const norm=normal(a,b,c)
   if(!norm)continue
   if(occludes&&Math.abs(norm[2])>1e-9){
    const pts=a[2]>=0&&b[2]>=0&&c[2]>=0&&a[2]<=far&&b[2]<=far&&c[2]<=far?[a,b,c]:clip(clip([a,b,c],0,1),far,-1)
    if(pts.length>2)faces.push({...bounds(pts),pts,sign:Math.sign(norm[2]),depth:p=>a[2]-((p[0]-a[0])*norm[0]+(p[1]-a[1])*norm[1])/norm[2]})
   }
   function add(u,v){
    const k=keys[u]<keys[v]?keys[u]+'|'+keys[v]:keys[v]+'|'+keys[u]
    const prev=adj.get(k)
    if(!prev){adj.set(k,{a:points[u],b:points[v],n:norm});return}
    const dot=norm[0]*prev.n[0]+norm[1]*prev.n[1]+norm[2]*prev.n[2]
    prev.shared=true
    if(Math.abs(dot)<.999999&&(dot<cos||norm[2]*prev.n[2]<0))prev.feature=true
    if(norm[2]*prev.n[2]<0)prev.silhouette=true
   }
   add(ia,ib);add(ib,ic);add(ic,ia)
  }
  for(const entry of adj.values()){
   if(entry.shared&&!entry.feature)continue
   let {a,b}=entry
   if(a[2]>b[2])[a,b]=[b,a]
   if(b[2]<=0||a[2]>=far)continue
   if(a[2]<0)a=mix(a,b,-a[2]/(b[2]-a[2]))
   if(b[2]>far)b=mix(a,b,(far-a[2])/(b[2]-a[2]))
   if(Math.hypot(a[0]-b[0],a[1]-b[1])<tolerance)continue
   edges.push({a,b,info,silhouette:!!entry.silhouette||!entry.shared})
  }
 }
 function cap(pts){
  const area=cross(...pts)
  if(Math.abs(area)>1e-10)faces.push({...bounds(pts),pts,sign:Math.sign(area),depth:()=>0})
 }
 function visible(){
  const root=tree(faces),segments=[],seen=new Set()
  for(const {a,b,info,silhouette} of edges){
   const box=bounds([a,b]),z=Math.max(a[2],b[2]),blocks=[]
   const hits=t=>t.z<z-tolerance&&t.x1>=box.x&&t.x<=box.x1&&t.y1>=box.y&&t.y<=box.y1
   function visit(node){
    if(!node||!hits(node))return
    if(!node.nodes)return node.left.z<node.right.z?visit(node.left)||visit(node.right):visit(node.right)||visit(node.left)
    for(const f of node.nodes)if(hits(f)){
     const cut=hidden(a,b,f)
     if(!cut)continue
     if(cut[0]<=0&&cut[1]>=1)return true
     blocks.push(cut)
    }
   }
   if(visit(root))continue
   function emit(start,end){
    if(end-start<1e-9)return
    const p=mix(a,b,start),q=mix(a,b,end),u=key(p.slice(0,2)),v=key(q.slice(0,2))
    if(u===v)return
    const id=u<v?u+'|'+v:v+'|'+u
    if(seen.has(id))return
    seen.add(id)
    segments.push({...info,a:p,b:q,silhouette})
   }
   let start=0
   for(const [lo,hi] of blocks.sort((r,s)=>r[0]-s[0])){
    emit(start,lo);start=Math.max(start,hi)
    if(start>=1)break
   }
   emit(start,1)
  }
  return segments
 }
 return {mesh,visible,cap}
}
