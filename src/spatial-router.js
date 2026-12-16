// Orthogonal routing in a horizontal service band. Obstacles are conservatively
// expanded by the largest collar/flange, including the full vertical slope range.
import {along,angle,len,dist,kinds,height,annotation} from './model.js'
import {pipeDrop,domain} from './services.js'
import {stairPolygon} from './ai-spatial.js'
const solids=new Set('wall glass sweep part column beam brace basewall footing floor roof roofExtrude ceiling soffit fascia gutter stairs ramp mass truss compound ifcRef sofa table sanitary riser slabEdge'.split(' '))
const R=n=>Math.round(n*1e6)/1e6
const intersects=(a,b,o)=>Math.max(a[0],b[0])>=o.x0&&Math.min(a[0],b[0])<=o.x1&&Math.max(a[1],b[1])>=o.z0&&Math.min(a[1],b[1])<=o.z1
function footprint(e){
 if(e.k==='stairs')return stairPolygon(e)
 if(e.k==='ifcRef')return e.outline
 if(e.poly?.length)return e.poly
 if(kinds[e.k][2]==='rect')return [e.a,e.b]
 if(e.b){
  if(e.curve)return Array.from({length:65},(_,i)=>along(e,i*len(e)/64))
  return [e.a,e.b]
 }
 const c=Math.abs(Math.cos(angle(e))),s=Math.abs(Math.sin(angle(e)))
 const dx=(c*e.w+s*(e.depth||e.w))/2,dz=(s*e.w+c*(e.depth||e.w))/2
 return [[e.a[0]-dx,e.a[1]-dz],[e.a[0]+dx,e.a[1]+dz]]
}
export function serviceObstacles(d,{low,high,radius,clearance,ignore=[]}){
 const obstacles=[]
 for(const e of d.items){
  if(ignore.includes(e.id)||e.demolished||annotation(e.k)||!solids.has(e.k)&&!domain(e.k))continue
  const bottom=height(d,e)-pipeDrop(e),top=height(d,e)+e.h+(e.roofRise||0)
  const margin=domain(e.k)?.025:0
  if(bottom-margin>=high+clearance||top+margin<=low-clearance)continue
  const pad=radius+clearance+margin+(kinds[e.k][2]==='line'&&e.k!=='stairs'?(e.stackWidth||e.w)/2:0)
  const points=footprint(e)
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const [x,z] of points){x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1)}
  if(![x0,x1,z0,z1].every(Number.isFinite))throw Error('Contorno no disponible para #'+e.id)
  obstacles.push({id:e.id,x0:x0-pad,x1:x1+pad,z0:z0-pad,z1:z1+pad,bottom,top})
 }
 return obstacles
}
// A* on the coordinates of the expanded obstacles. State includes incoming direction.
class MinHeap {
 data=[]
 push(item){
  let i=this.data.length
  while(i>0){
   const parent=(i-1)>>1
   if(this.data[parent].rank<=item.rank)break
   this.data[i]=this.data[parent];i=parent
  }
  this.data[i]=item
 }
 pop(){
  const data=this.data,first=data[0],last=data.pop()
  if(data.length){
   let i=0
   while(2*i+1<data.length){
    let child=2*i+1
    if(child+1<data.length&&data[child+1].rank<data[child].rank)child++
    if(data[child].rank>=last.rank)break
    data[i]=data[child];i=child
   }
   data[i]=last
  }
  return first
 }
}
const manhattan=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])
export function orthogonalPath(start,end,obstacles,{stretch=6,turn=.4,startDir,endDir,minLeg=.08}={}){
 const x0=Math.min(start[0],end[0])-stretch,x1=Math.max(start[0],end[0])+stretch
 const z0=Math.min(start[1],end[1])-stretch,z1=Math.max(start[1],end[1])+stretch
 const obs=obstacles.filter(o=>intersects([x0,z0],[x1,z1],o))
 const blocked=obs.find(o=>intersects(start,start,o)||intersects(end,end,o))
 if(blocked)throw Error('El conector invade la zona de reserva de #'+blocked.id)
 const xs=new Set([start[0],end[0]]),zs=new Set([start[1],end[1]])
 const gap=.002
 for(const o of obs){
  if(o.x0>x0)xs.add(R(o.x0-gap))
  if(o.x1<x1)xs.add(R(o.x1+gap))
  if(o.z0>z0)zs.add(R(o.z0-gap))
  if(o.z1<z1)zs.add(R(o.z1+gap))
 }
 for(const p of [start,end])for(const sign of [-1,1]){
  xs.add(R(p[0]+sign*minLeg));zs.add(R(p[1]+sign*minLeg))
 }
 const X=[...xs].sort((a,b)=>a-b),Z=[...zs].sort((a,b)=>a-b)
 if(X.length*Z.length>200000)throw Error('Zona congestionada. Acota el recorrido a un tramo más corto.')
 const queue=new MinHeap(),best=new Map()
 const directions=[[1,0],[0,1],[-1,0],[0,-1]]
 function visit(i,j,dir,price,parent){
  const key=(i*Z.length+j)*5+dir
  if(best.has(key)&&best.get(key)<=price+1e-8)return
  const p=[X[i],Z[j]]
  best.set(key,price)
  queue.push({key,p,i,j,dir,price,parent,rank:price+manhattan(p,end)})
 }
 visit(X.indexOf(start[0]),Z.indexOf(start[1]),4,0,null)
 let steps=0
 while(queue.data.length){
  const cur=queue.pop()
  if(cur.price!==best.get(cur.key))continue
  if(++steps>60000)throw Error('Demasiadas alternativas. Divide el recorrido en tramos.')
  if(dist(cur.p,end)<1e-7){
   const path=[]
   for(let p=cur;p;p=p.parent)path.unshift(p.p)
   return path
  }
  for(const [dir,[u,v]] of directions.entries()){
   if(cur.dir!==4&&cur.dir%2===dir%2)continue
   if(!cur.parent&&startDir&&u*startDir[0]+v*startDir[1]<.5)continue
   for(let i=cur.i+u,j=cur.j+v;i>=0&&j>=0&&i<X.length&&j<Z.length;i+=u,j+=v){
    const p=[X[i],Z[j]]
    if(obs.some(o=>intersects(cur.p,p,o)))break
    const L=manhattan(cur.p,p)
    if(L<minLeg-1e-6)continue
    if(endDir&&dist(p,end)<1e-7&&u*endDir[0]+v*endDir[1]>-.5)continue
    visit(i,j,dir,cur.price+L+(cur.dir===4?0:turn),cur)
   }
  }
 }
 throw Error('Sin ruta libre entre conectores en esta banda. Revisa la cota y los pasos de muro.')
}
function segmentOverlap(a,b,o){
 let lo=0,hi=1
 for(const [i,min,max] of [[0,o.x0,o.x1],[1,o.z0,o.z1]]){
  const u=b[i]-a[i]
  if(Math.abs(u)<1e-10){if(a[i]<min||a[i]>max)return false;continue}
  const i0=(min-a[i])/u,i1=(max-a[i])/u
  lo=Math.max(lo,Math.min(i0,i1));hi=Math.min(hi,Math.max(i0,i1))
  if(hi<lo)return false
 }
 return true
}
export function checkPath(path,obs){
 return [...new Set(path.slice(1).flatMap((b,i)=>obs.filter(o=>segmentOverlap(path[i],b,o)).map(o=>o.id)))]
}

