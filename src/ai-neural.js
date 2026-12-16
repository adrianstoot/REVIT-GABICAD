// Consume only visual predictions, never project-specific reference geometry.
export async function inferDrawing(uri){
 if(typeof location==='undefined'||!['127.0.0.1','localhost'].includes(location.hostname))return null
 const res=await fetch('/api/ai/plan-vision',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:uri.split(',')[1]}),signal:AbortSignal.timeout(62000)})
 if(!res.ok)return null
 const data=await res.json()
 return data.ok?data:null
}
const delta=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function nearest(p,a,b){
 const vx=b[0]-a[0],vy=b[1]-a[1],t=Math.min(1,Math.max(0,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/(vx*vx+vy*vy||1)))
 return [a[0]+t*vx,a[1]+t*vy]
}
export function identifyComponents(source,net,raster,dimensions){
 if(!net?.wall)return source
 const mask=atob(net.wall),step=net.stride,w=Math.floor(net.width/step)
 const prob=(x,y)=>(mask.charCodeAt(Math.floor(y/step)*w+Math.floor(x/step))||0)/255
 const [x0,y0,x1,y1]=source.rect
 const px=(x1-x0)/dimensions.ancho
 const candidates=net.regions.filter(r=>r.score>.36&&r.rect[0]>=x0-20&&r.rect[2]<=x1+20&&r.rect[1]>=y0-20&&r.rect[3]<=y1+20)
 function confidence([a,b,t]){
  const n=Math.max(6,Math.ceil(delta(a,b)/step)),dx=b[0]-a[0],dy=b[1]-a[1]
  let sum=0
  for(let i=0;i<n;i++)sum+=prob(a[0]+dx*(i+.5)/n,a[1]+dy*(i+.5)/n)
  return sum/n
 }
 const stairs=candidates.filter(r=>r.treads)
 const lifts=candidates.filter(r=>r.label==='lift'&&r.score>.6&&r.votes>=2&&Math.min(r.rect[2]-r.rect[0],r.rect[3]-r.rect[1])>px*.92)
 const inside=(p,[x,y,u,v],m=0)=>p[0]>=x+m&&p[0]<=u-m&&p[1]>=y+m&&p[1]<=v-m
 const preliminary=source.walls.filter(([a,b])=>![...stairs,...lifts].some(r=>inside(a,r.treads||r.rect,-2)&&inside(b,r.treads||r.rect,-2)&&delta(a,b)<(r.treads?1.9:1.55)*px)).map(l=>[...l,confidence(l)])
 const confirmed=preliminary.filter(([a,b,t,score])=>score>.30||delta(a,b)>(x1-x0)*.22||score>.12&&Math.max(a[1],b[1])>y1-px*.45&&delta(a,b)>px*.85)
 const walls=confirmed.length>=4?confirmed.map(([a,b,t])=>[a,b,t]):source.walls.slice()
 const components=[],openings=[]
 // Rejoin a single axis split at tees or by annotations. Never bridge wide gaps without a detected door.
 for(let i=0;i<walls.length;i++){
  const [a,b,t]=walls[i],r=delta(a,b),ux=(b[0]-a[0])/r,uy=(b[1]-a[1])/r
  const proj=p=>(p[0]-a[0])*ux+(p[1]-a[1])*uy,dev=p=>Math.abs((p[0]-a[0])*uy-(p[1]-a[1])*ux)
  for(let j=walls.length-1;j>i;j--){
   const [c,d,s]=walls[j]
   if(Math.max(dev(c),dev(d))>Math.max(t,s)*.7||Math.max(s,t)>2*Math.min(s,t))continue
   const gap=Math.max(Math.min(proj(c),proj(d))-proj(b),-Math.max(proj(c),proj(d)))
   if(gap>Math.max(t,s)*2.5){
    const p0=proj(c)>0?proj(b):Math.max(proj(c),proj(d))
    let covered=0
    const n=48
    for(let k=0;k<n;k++){
     const l=p0+(k+.5)*gap/n
     const x=a[0]+l*ux,y=a[1]+l*uy
     const edge=f=>[-2,-1,0,1,2].some(m=>raster.ink[Math.round(y+ux*(f+m))*raster.w+Math.round(x-uy*(f+m))]===1)
     if(edge(t/2)||edge(-t/2))covered++
    }
    if(covered<n*.7)continue
   }
   const pa=Math.min(proj(c),proj(d),0),pb=Math.max(proj(c),proj(d),proj(b))
   b[0]=a[0]+pb*ux;b[1]=a[1]+pb*uy
   a[0]+=pa*ux;a[1]+=pa*uy
   walls.splice(j,1)
  }
 }
 // Close corners only where nearby axes really intersect.
 for(const [a,b,t] of walls){
  for(const [p,q] of [[a,b],[b,a]]){
   const vec=[q[0]-p[0],q[1]-p[1]],l=delta(p,q)
   let best
   for(const [c,d,w] of walls){
    if(c===a)continue
    const u=d[0]-c[0],v=d[1]-c[1],det=vec[0]*v-vec[1]*u
    if(Math.abs(det)<.45*l*delta(c,d))continue
    const k=((c[0]-p[0])*v-(c[1]-p[1])*u)/det
    const r=[p[0]+vec[0]*k,p[1]+vec[1]*k],distance=delta(p,r)
    if(distance>Math.max(t,w)*2.8||distance>l*.45||delta(nearest(r,c,d),r)>Math.max(w,t)*2.8||best&&best.distance<=distance)continue
    best={r,distance}
   }
   if(best){p[0]=best.r[0];p[1]=best.r[1]}
  }
 }
 for(const region of stairs){
  let [x,y,u,v]=region.treads
  const w=((region.vertical?u-x:v-y)-.2*px)/2
  if(w<.55*px||w>3*px)continue
  const a=region.vertical?[u-w/2,y]:[x,y+w/2],b=region.vertical?[u-w/2,v+w]:[u+w,y+w/2]
  if(!components.some(([k,p])=>k==='stairs'&&delta(p,a)<w))components.push(['stairs',a,b,w,'Escalera · sentido y altura pendientes'])
 }
 for(const {rect:[x,y,u,v]} of lifts){
  const t=Math.max(4,Math.min(u-x,v-y)*.07)
  for(const [a,b] of [[[x,y],[u,y]],[[x,y],[x,v]],[[u,y],[u,v]]]){
   if(!walls.some(([p,q])=>delta(a,nearest(a,p,q))<t*1.9&&delta(b,nearest(b,p,q))<t*1.9))walls.push([a,b,t,'Caja de ascensor'])
  }
  components.push(['floor',[x+t,y+t],[u-t,v-t],t,'Umbral de ascensor · revisar'])
 }
 for(const r of candidates){
  const [x,y,u,v]=r.rect,p=[(x+u)/2,(y+v)/2]
  if(r.label==='fixture'&&r.votes>=3&&r.score>.6&&Math.min(u-x,v-y)>px*.22&&Math.max(u-x,v-y)<px*1.3&&inside(p,source.rect,px*.1)){
   components.push(['symbol',p,null,Math.min(u-x,v-y),'Equipo detectado · familia pendiente'])
  }
 }
 for(const r of candidates.filter(c=>c.hinge&&c.swingScore>.8)){
  const [p,q]=[r.hinge,r.closed],width=delta(p,q)
  if(width<px*.5||width>px*2.7)continue
  const i=p[0]===q[0]?1:0,j=1-i
  const lo=Math.min(p[i],q[i]),hi=lo+width,mid=(lo+hi)/2
  const hosts=walls.map(([a,b,t],index)=>({index,a,b,t,gap:Math.max(0,lo-b[i],a[i]-hi),error:Math.abs(a[j]-p[j])}))
    .filter(h=>h.a[j]===h.b[j]&&h.a[i]<h.b[i]&&h.error<=Math.max(h.t,px*.13)&&h.gap<px*.22)
    .sort((a,b)=>a.gap+a.error-b.gap-b.error)
  const host=hosts[0]
  if(!host)continue
  const {a,b,t,index}=host
  const c=[...p];c[j]=a[j];c[i]=mid
  if(openings.some(([idx,z,w])=>idx===index&&delta(z,c)<(w+width)/2+1))continue
  a[i]=Math.min(a[i],lo-t*.65);b[i]=Math.max(b[i],hi+t*.65)
  openings.push([index,c,width,r.sign*(i?-1:1)<0,p[i]>q[i]])
 }
 const marks=[]
 for(const m of net.marks||[]){
  const [x,y,u,v]=m.rect,p=[(x+u)/2,(y+v)/2],a=u-x,b=v-y
  if(m.color==='fixture'||!inside(p,source.rect,-px)||marks.some(t=>inside(p,t.rect)))continue
  const square=Math.min(a,b)/Math.max(a,b)
  const isBox=m.label==='inspection'&&m.score>.85&&square>.68&&Math.min(a,b)>px*.26
  const isChannel=m.label==='grate'&&m.score>.6&&square<.3
  const rails=source.networks.filter(([color,r,s])=>color===m.color&&inside(r,m.rect,-6)&&inside(s,m.rect,-6))
  const repeated=rails.length>1&&square<.25&&Math.min(a,b)>.1*px
  if(isBox||isChannel||repeated)marks.push({...m,shape:isBox?'box':'channel',unresolved:!isBox&&!isChannel})
 }
 const networks=source.networks.filter(([color,a,b])=>!marks.some(m=>color===m.color&&inside(a,m.rect,-7)&&inside(b,m.rect,-7)))
 return {...source,walls,components,openings,networks,marks,prediction:{regions:candidates,wallCandidates:preliminary.length,accepted:confirmed.length}}
}
