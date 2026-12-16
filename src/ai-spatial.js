// Geometric inference in metres. Only anchored edges can complete the envelope.
// Straight segments are split at junctions before tracing faces. No bounding-box floor.
import {make,add,validate} from './model.js'
const diff=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const norm=v=>Math.hypot(...v),dist=(a,b)=>norm(diff(a,b)),cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const unit=(a,b)=>diff(b,a).map(x=>x/dist(a,b))
const shift=(p,u,d)=>p.map((v,i)=>+(v+d*u[i]).toFixed(5))
const closest=(p,w)=>{
 const u=unit(w.a,w.b)
 return shift(w.a,u,Math.min(dist(w.a,w.b),Math.max(0,dot(diff(p,w.a),u))))
}
const distance=(p,w)=>dist(p,closest(p,w))
function intersect(a,b){
 const u=diff(a.b,a.a),v=diff(b.b,b.a),det=cross(u,v)
 if(Math.abs(det)<.001*norm(u)*norm(v))return null
 return shift(a.a,u,cross(diff(b.a,a.a),v)/det)
}
const edges=loop=>loop.map((a,i)=>({a,b:loop[(i+1)%loop.length]}))
const area=loop=>edges(loop).reduce((sum,{a,b})=>sum+cross(a,b),0)/2
const inside=(p,loop)=>edges(loop).filter(({a,b})=>(a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]).length%2===1
function rayFaces(walls){
 const nodes=new Map()
 const node=p=>{
  const key=p.map(k=>Math.round(k*200)).join('/')
  if(!nodes.has(key))nodes.set(key,{key,p,links:new Set()})
  return nodes.get(key)
 }
 const pts=new Map(walls.map(w=>[w,[w.a,w.b]]))
 for(const w of walls)for(const z of walls){
  if(w===z)continue
  const p=intersect(w,z)
  if(p&&distance(p,w)<.001&&distance(p,z)<.001)pts.get(w).push(p)
 }
 for(const [w,list] of pts){
  list.sort((a,b)=>dist(w.a,a)-dist(w.a,b))
  let prev=node(list[0])
  for(const p of list.slice(1)){
   const v=node(p)
   if(prev!==v){prev.links.add(v);v.links.add(prev);prev=v}
  }
 }
 for(const v of nodes.values()){
  const angle=z=>Math.atan2(z.p[1]-v.p[1],z.p[0]-v.p[0])
  v.ring=[...v.links].sort((a,b)=>angle(a)-angle(b))
 }
 const faces=[],seen=new Set()
 for(const n of nodes.values())for(const first of n.ring){
  let a=n,b=first
  const path=[]
  for(let i=0;i<4*nodes.size+5;i++){
   const k=a.key+'>'+b.key
   if(seen.has(k))break
   seen.add(k)
   if(path.length>1&&path.at(-2)===a)path.pop()
   else if(path.at(-1)!==a)path.push(a)
   const next=b.ring[(b.ring.indexOf(a)+b.ring.length-1)%b.ring.length]
   a=b;b=next
  }
  if(a!==n||b!==first)continue
  // Remove backtracking spurs at internal partitions.
  let poly=path.map(v=>v.p),more=true
  while(more&&poly.length>=3){
   more=false
   for(let j=0;j<poly.length;j++){
    const a=poly[(j+poly.length-1)%poly.length],p=poly[j],b=poly[(j+1)%poly.length]
    if(dist(a,p)<.005||dist(a,b)<.005||Math.abs(cross(diff(a,p),diff(b,p)))<.0001){
     poly.splice(j,1);more=true;break
    }
   }
  }
  if(poly.length>=3&&new Set(poly).size===poly.length&&Math.abs(area(poly))>.5)faces.push(poly)
 }
 return faces.sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)))
}
function hull(points){
 const half=ps=>{
  const stack=[]
  for(const p of ps){
   while(stack.length>1&&cross(diff(stack.at(-1),stack.at(-2)),diff(p,stack.at(-1)))<.0001)stack.pop()
   stack.push(p)
  }
  return stack.slice(0,-1)
 }
 points=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 return [...half(points),...half(points.reverse())]
}
function exterior(walls){
 const all=walls.flatMap(w=>[w.a,w.b]),outer=hull(all),faces=rayFaces(walls)
 if(outer.length<3||Math.abs(area(outer))<1)return {poly:null,gaps:[]}
 const complete=faces.find(f=>all.every(p=>inside(p,f)||edges(f).some(w=>distance(p,w)<.22)))
 if(complete)return {poly:complete,gaps:[],source:'ciclo de muros'}
 // A gap may represent a door or an open facade. It completes the slab only, never creates a solid wall.
 const gaps=[]
 let supported=0,total=0
 for(const e of edges(outer)){
  const L=dist(e.a,e.b),u=unit(e.a,e.b),n=Math.max(2,Math.ceil(L/.08))
  let start
  for(let j=0;j<=n;j++){
   const p=shift(e.a,u,j*L/n)
   const hit=walls.some(w=>distance(p,w)<.16+w.w*.5)
   if(j<n){total+=L/n;if(hit)supported+=L/n}
   if(!hit&&!start)start=p
   if((hit||j===n)&&start){
    if(dist(start,p)>.15)gaps.push({a:start,b:p,length:+dist(start,p).toFixed(3)})
    start=null
   }
  }
 }
 const coverage=supported/total
 const safe=coverage>.79&&gaps.length<=6&&gaps.every(g=>g.length<total*.13)
 return {poly:safe?outer:null,gaps,coverage,source:safe?'borde provisional con vanos':'sin perímetro justificable'}
}
function resolveWalls(d,report){
 const walls=d.items.filter(e=>e.k==='wall'&&!e.curve)
 const openings=d.items.filter(e=>e.host)
 const reference=new Map(openings.map(e=>[e,e.a.slice()]))
 const removed=new Set()
 for(const w of walls){
  if(removed.has(w))continue
  for(const z of walls){
   if(w===z||removed.has(z)||w.l!==z.l)continue
   const u=unit(w.a,w.b),L=dist(w.a,w.b),v=unit(z.a,z.b)
   if(Math.abs(cross(u,v))>.022)continue
   const offset=cross(u,diff(z.a,w.a)),t=dot(u,diff(z.a,w.a)),s=dot(u,diff(z.b,w.a))
   const overlap=Math.min(L,Math.max(t,s))-Math.max(0,Math.min(t,s))
   if(Math.abs(offset)>Math.min(.24,(w.w+z.w)*.75)||overlap<Math.min(L,dist(z.a,z.b))*.32)continue
   const newOrigin=shift(w.a,[-u[1],u[0]],offset*.5)
   w.a=shift(newOrigin,u,Math.min(0,t,s));w.b=shift(newOrigin,u,Math.max(L,t,s))
   w.w=+Math.max(w.w,z.w,Math.abs(offset)+(w.w+z.w)/2).toFixed(4)
   w.type='Muro · '+Math.round(w.w*1000)+' mm'
   for(const e of openings)if(e.host===z.id)e.host=w.id
   removed.add(z)
  }
 }
 const keep=walls.filter(w=>!removed.has(w))
 for(const w of keep){
  for(const k of ['a','b']){
   const p=w[k],L=dist(w.a,w.b)
   let nearest=.001+Math.min(.38,L*.42),hit=null
   for(const z of keep){
    if(z===w||w.l!==z.l)continue
    const c=intersect(w,z)
    if(!c||dist(c,p)>=nearest||distance(c,z)>Math.min(.32,dist(z.a,z.b)*.42))continue
    if(openings.some(o=>o.host===w.id&&dist(c,reference.get(o))<o.w/2+.01))continue
    nearest=dist(c,p);hit=c
   }
   if(hit)w[k]=hit
  }
 }
 for(const e of openings){
  const host=keep.find(w=>w.id===e.host)
  if(host)e.t=dist(host.a,closest(reference.get(e),host))
 }
 // Correct overshooting free ends at the drawing perimeter. Use only parallel facade evidence.
 for(const w of keep)for(const k of ['a','b']){
  const p=w[k],q=w[k==='a'?'b':'a']
  if(keep.some(z=>w!==z&&distance(p,z)<.02))continue
  const i=Math.abs(p[0]-q[0])>Math.abs(p[1]-q[1])?0:1,j=1-i
  if(Math.abs(p[j]-q[j])>.01)continue
  const sign=Math.sign(p[i]-q[i])
  const extreme=Math.max(...keep.flatMap(z=>[sign*z.a[i],sign*z.b[i]]))
  if(extreme-sign*p[i]>.015)continue
  const align=keep.filter(z=>Math.abs(z.a[i]-z.b[i])<.01&&dist(z.a,z.b)>.85&&Math.abs(z.a[i]-p[i])<Math.max(.26,w.w*1.35))
  if(align.length>1){
   const v=align.map(z=>z.a[i]).sort((a,b)=>a-b)
   p[i]=v[Math.floor(v.length/2)]
  }
 }
 // Tiny unattached pairs of lines are review candidates rather than walls.
 const omit=keep.filter(w=>dist(w.a,w.b)<1.1&&!openings.some(e=>e.host===w.id)&&!keep.some(z=>z!==w&&[w.a,w.b].some(p=>distance(p,z)<.13+z.w/2)))
 report.detached=omit.map(w=>({a:w.a,b:w.b}))
 report.merged=removed.size
 for(const w of omit)removed.add(w)
 d.items=d.items.filter(e=>!removed.has(e))
 return keep.filter(w=>!removed.has(w))
}
import {stairPolygon} from './stair-layout.js'
export {stairPolygon}
export function wallClearance(poly,w){
 if(inside(w.a,poly)||inside(w.b,poly))return -w.w/2
 let gap=Infinity
 for(const e of edges(poly)){
  const p=intersect(e,w)
  if(p&&distance(p,e)<.0001&&distance(p,w)<.0001)return -w.w/2
  gap=Math.min(gap,distance(w.a,e),distance(w.b,e),distance(e.a,w),distance(e.b,w))
 }
 return gap-w.w/2
}
function locateStair(e,walls,poly){
 const u=unit(e.a,e.b),v=[-u[1],u[0]],L=dist(e.a,e.b)
 let best=null,penalty=Infinity
 const offsets=[0,.035,-.035,.075,-.075,.125,-.125,.18,-.18,.24,-.24]
 for(const trim of [0,.04,.08,.12,.16,.20])for(const x of offsets)for(const y of offsets){
  const w=e.w-trim,score=trim*2+Math.hypot(x,y)
  if(score>=penalty||w<.72||L-w<.8)continue
  const a=shift(shift(e.a,u,x),v,y),b=shift(a,u,L)
  const footprint=stairPolygon({...e,a,b,w})
  if(poly&&footprint.some(p=>!inside(p,poly)))continue
  const clearance=Math.min(...walls.map(z=>wallClearance(footprint,z)))
  if(clearance<.035)continue
  best={a,b,w:+w.toFixed(4),clearance:+clearance.toFixed(4),riserCount:2*Math.max(3,Math.round((L-w)/.26)),fitFlight:true}
  penalty=score
 }
 return best
}
export function spatialSolve(d){
 const report={held:[],stairs:[],assumptions:[],verified:false}
 const walls=resolveWalls(d,report)
 const {poly,...meta}=exterior(walls)
 report.exterior=meta
 if(poly&&!d.items.some(i=>i.k==='floor'&&i.poly?.length&&i.l===0&&Math.abs(i.off+i.h)<1e-6)){
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1])
  const a=[Math.min(...xs),Math.min(...ys)],b=[Math.max(...xs),Math.max(...ys)]
  add(d,make('floor',0,{a,b,poly,h:.18,off:-.18,mat:'Hormigón',type:'Solera · contorno inferido',surveyPending:['espesor','borde']}))
  report.exterior.area=+Math.abs(area(poly)).toFixed(3)
 }
 for(const e of d.items.filter(e=>e.k==='stairs')){
  const result=locateStair(e,walls.filter(w=>w.l===e.l),poly)
  if(!result){report.held.push({item:e,reason:'La escalera invade un muro o queda fuera del contorno'});continue}
  Object.assign(e,result);report.stairs.push({id:e.id,clearance:e.clearance,steps:e.riserCount})
 }
 d.items=d.items.filter(e=>!report.held.some(r=>r.item===e))
 validate(d)
 d.survey.spatial=report
 return report
}
export {exterior}

