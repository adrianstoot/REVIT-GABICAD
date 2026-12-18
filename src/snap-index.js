// Snap primitives in drawing coordinates. A map lives for one rendered view,
// so changing either the document or camera invalidates its projected index.
import {along,angle,annotation,dist,kinds,len} from './model.js'
import {sampleWallCurve,evalWallCurveAt} from './nurbs-math.js'
import {computeLevelWallMiters} from './wall-joins.js'
import {domain,pipeDrop} from './services.js'
import {stairPolygon} from './stair-layout.js'

const cache=new WeakMap()
const cell=48
export const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
export function parameter(p,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz
 return den?((p[0]-a[0])*dx+(p[1]-a[1])*dz)/den:0
}
export function crossing(u,v){
 const dx=u.b[0]-u.a[0],dz=u.b[1]-u.a[1],ex=v.b[0]-v.a[0],ez=v.b[1]-v.a[1]
 const den=dx*ez-dz*ex
 if(Math.abs(den)<1e-10)return
 const x=v.a[0]-u.a[0],z=v.a[1]-u.a[1]
 const t=(x*ez-z*ex)/den,s=(x*dz-z*dx)/den
 if(t<0||t>1||s<0||s>1)return
 const y=u.y+(u.y2-u.y)*t
 if(Math.abs(y-v.y-(v.y2-v.y)*s)>.001)return
 return {p:mix(u.a,u.b,t),y}
}

export function snapIndex(D,S,map,screen){
 const cached=cache.get(map)
 if(cached?.doc===D&&cached.level===S.level&&cached.count===D.items.length)return cached
 const bins=new Map(),refs=[[],[]],three=map.three
 const visible=map.snapItems||D.items.filter(e=>S.visible(e)&&(three?!annotation(e.k)&&e.k!=='shaft':e.l===S.level||e.k==='grid'))
 const elements=new Map(visible.map(e=>[e.id,e])),walls=new Map()
 if(!map.snapMiters)for(const e of visible)if(e.k==='wall'&&e.b&&!e.curve&&!e.faceShell){
  if(!walls.has(e.l))walls.set(e.l,[])
  walls.get(e.l).push(e)
 }
 const miters=map.snapMiters||new Map()
 for(const [l,group] of walls)miters.set(l,computeLevelWallMiters(group))
 const insert=(p,f)=>{
  const key=Math.floor(p[0]/cell)+','+Math.floor(p[1]/cell)
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(f)
 }
 for(const el of visible){
  const {a,b,k,l,w,h}=el,md=kinds[k]?.[2],host=elements.get(el.host),mep=domain(k)
  if(!a||!md||['room','dim','text','rasterRef','symbol','legend','coordinate','spot','keynote'].includes(k))continue
  const base=(D.levels[l]?.y||0)+(el.off||0)+(host?.off||0)
  const low=three?base:0,top=three?base+(h||0):0
  const anchor=(p,y,kind='end',role='axis',align=true)=>{
   if(!p||map.clipped?.(p,y))return
   const xy=screen(p,y)
   if(!Number.isFinite(xy[0]+xy[1]))return
   const f={p,y,kind,role,el,xy}
   insert(xy,f)
   if(align&&role==='axis'&&l===S.level&&kind!=='mid')for(const list of refs)list.push(f)
  }
  const edge=(a,b,y,role='axis',y2=y,curve=null)=>{
   const A=screen(a,y),B=screen(b,y2)
   if(!Number.isFinite(A[0]+A[1]+B[0]+B[1]))return
   const f={a,b,y,y2,A,B,el,role,curve}
   // Traverse the visible portion only, even when zoomed into a very long grid.
   let lo=0,hi=1
   for(const [i,size] of [[0,map.W],[1,map.H]])if(size){
    const d=B[i]-A[i]
    if(!d){if(A[i]<-cell||A[i]>size+cell)return;continue}
    const t=(-cell-A[i])/d,u=(size+cell-A[i])/d
    lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u))
   }
   if(lo>hi)return
   const n=Math.max(1,Math.min(4096,Math.ceil(dist(A,B)*(hi-lo)/cell)))
   for(let j=0;j<=n;j++)insert(mix(A,B,lo+(hi-lo)*j/n),f)
   if(!curve)anchor(mix(a,b,.5),(y+y2)/2,'mid',role)
  }
  const polygon=(ps,y,role='boundary')=>{
   ps.forEach((p,i)=>{
    anchor(p,y,'end',role)
    edge(p,ps[(i+1)%ps.length],y,role)
   })
  }
  const heights=three&&top!==low?[low,top]:[low]
  if(mep){
   const y=three?base+h/2:0
   anchor(a,y,b?'end':'center')
   if(b){
    const y2=three?y-pipeDrop(el):0
    anchor(b,y2);edge(a,b,y,'axis',y2)
   }
  }else if(md==='host'&&host){
   for(const y of heights){
    const start=along(host,el.t-w/2),end=along(host,el.t+w/2)
    anchor(start,y);anchor(end,y);edge(start,end,y)
   }
  }else if(el.poly?.length>=3||md==='rect'&&b){
   const ps=el.poly?.length>=3?el.poly:[a,[b[0],a[1]],b,[a[0],b[1]]]
   for(const y of heights){
    polygon(ps,y,'axis')
    if(!el.poly&&b)anchor(mix(a,b,.5),y,'center')
   }
  }else if(b&&md==='line'){
   if(k==='stairs'||k==='ramp'){
    anchor(a,low);anchor(b,top)
    if(!three)polygon(stairPolygon(el),low)
    continue
   }
   const m=miters.get(l)?.get(el.id)
   for(const y of heights){
    anchor(a,y);anchor(b,y)
    if(el.curve){
     const {samples}=sampleWallCurve(el,40)
     anchor(along(el,len(el)/2),y,'mid')
     for(let i=1;i<samples.length;i++){
      const s=samples[i-1],t=samples[i]
      edge(s.pt,t.pt,y,'axis',y,[s.t,t.t])
     }
    }else{
     edge(a,b,y)
     if(m)polygon([m.leftA,m.leftB,m.rightB,m.rightA],y,'face')
    }
   }
  }else if(md==='point'){
   for(const y of heights){
    anchor(a,y,'center')
    if(k==='column'&&!/circular|redondo|tubo redondo/i.test(el.type)){
     const r=angle(el),c=Math.cos(r)*w/2,s=Math.sin(r)*w/2
     polygon([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[a[0]+c*u-s*v,a[1]+s*u+c*v]),y,'face')
    }else if(k==='column'||k==='tree'){
     for(const [u,v] of [[0,1],[0,-1],[1,0],[-1,0]])anchor([a[0]+w*u/2,a[1]+w*v/2],y,'quad')
    }
   }
  }
 }
 refs.forEach((r,i)=>r.sort((a,b)=>a.p[i]-b.p[i]))
 const index={doc:D,count:D.items.length,level:S.level,elements,
  around(x,y){
   const result=new Set(),ix=Math.floor(x/cell),iy=Math.floor(y/cell)
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const list=bins.get((ix+i)+','+(iy+j))
    if(list)for(const f of list)result.add(f)
   }
   return result
  },
  aligned(p,i,tol,excluded,origin){
   const r=refs[i]
   let lo=0,hi=r.length
   while(lo<hi){const j=(lo+hi)>>1;if(r[j].p[i]<p[i]-tol)lo=j+1;else hi=j}
   let best=null,delta=tol
   for(let j=lo;j<r.length&&r[j].p[i]<=p[i]+tol;j++){
    const f=r[j],d=Math.abs(f.p[i]-p[i])
    if(d>=delta||excluded.has(f.el.id)||origin&&dist(origin,f.p)<1e-6)continue
    delta=d;best=f.p
   }
   return best
  }}
 cache.set(map,index)
 return index
}

// Refine on the source curve instead of snapping to a tessellation vertex.
export function curveFoot(f,p,project){
 let [a,b]=f.curve
 const at=t=>evalWallCurveAt(f.el,t).pt
 for(let i=0;i<20;i++){
  const l=(2*a+b)/3,r=(a+2*b)/3
  if(dist(project(at(l)),p)<dist(project(at(r)),p))b=r
  else a=l
 }
 return at((a+b)/2)
}
