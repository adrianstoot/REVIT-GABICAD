// Public IDs stay on equipment, connectivity stays on individual ports.
// A hydronic loop must never be merged with another through an unrelated connector.
export function familyPorts(d,e,systems){
 const c=Math.cos(e.rot||0),s=Math.sin(e.rot||0)
 return (e.connectors||[]).map((cn,i)=>({
  key:e.id+':'+i,id:e.id,index:i,family:true,domain:cn.domain,
  system:cn.system||systems[cn.domain]?.[0],l:e.l,
  a:[e.a[0]+c*cn.x-s*cn.z,e.a[1]+s*cn.x+c*cn.z],
  y:d.levels[e.l].y+e.off+cn.y,
  diameter:cn.diameter,width:cn.width,height:cn.height,load:cn.flow||0
 }))
}
export function connectionGraph(d,{domain,network,systemNames,portLevel,pipeDrop}){
 const nodes=[],edges=new Map(),unconnected=[],links=[],index=new Map(),oversize=[]
 const xy=.035,dy=.06,cell=2
 const project=e=>e.family?[e]:e.b?[{a:e.a,y:portLevel(d,e,0)},{a:e.b,y:portLevel(d,e,1)}]:[{a:e.a,y:portLevel(d,e,0)}]
 const bucket=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell)
 for(const el of d.items){
  if(el.k==='compound')nodes.push(...familyPorts(d,el,systemNames))
  else if(domain(el.k))nodes.push({...el,domain:domain(el.k),system:network(el),key:el.id})
 }
 const adjacency=new Map(),byKey=new Map(),open=new Map()
 for(const n of nodes){
  edges.set(n.id,new Set());adjacency.set(n.key,new Set());byKey.set(n.key,n)
  const [x,z]=n.a,[u,v]=n.b||n.a
  const x0=Math.floor((Math.min(x,u)-xy)/cell),x1=Math.floor((Math.max(x,u)+xy)/cell)
  const z0=Math.floor((Math.min(z,v)-xy)/cell),z1=Math.floor((Math.max(z,v)+xy)/cell)
  if((x1-x0+1)*(z1-z0+1)>256){oversize.push(n);continue}
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
   const k=i+','+j
   if(!index.has(k))index.set(k,[])
   index.get(k).push(n)
  }
 }
 for(const n of nodes){
  for(const port of project(n)){
   const [x,z]=port.a
   let connected=false
   for(const other of [...index.get(bucket(x,z))||[],...oversize]){
    if(other.id===n.id||other.l!==n.l||other.domain!==n.domain||other.system!==n.system)continue
    const [u,v]=other.a,[X,Z]=other.b||other.a,dx=X-u,dz=Z-v
    let t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
    if(n.family&&other.b)t=t>.5?1:0
    const y=other.family?other.y:portLevel(d,other,t)
    if(Math.hypot(x-u-dx*t,z-v-dz*t)>xy||Math.abs(port.y-y)>dy)continue
    const cn=n.family?n:other.family?other:null,seg=n.family?other:n
    if(cn&&seg.b&&((cn.diameter&&Math.abs(cn.diameter-seg.w)>.001)||(cn.width&&Math.abs(cn.width-seg.w)>.001)||(cn.height&&Math.abs(cn.height-seg.h)>.001)))continue
    connected=true
    edges.get(n.id).add(other.id);edges.get(other.id).add(n.id)
    adjacency.get(n.key).add(other.key);adjacency.get(other.key).add(n.key)
   }
   const record={id:n.id,p:port.a,y:port.y,...(n.family?{connector:n.index,system:n.system,domain:n.domain}:{})}
   if(connected)links.push(record)
   else if(n.b||n.family){unconnected.push(record);open.set(n.key,(open.get(n.key)||0)+1)}
  }
 }
 for(const n of nodes)if(!n.b&&!n.family&&!adjacency.get(n.key).size){
  unconnected.push({id:n.id,p:n.a,y:portLevel(d,n,0)});open.set(n.key,1)
 }
 const nets=[],components=[],seen=new Set()
 for(const n of nodes){
  if(seen.has(n.key))continue
  const keys=new Set([n.key]),ids=new Set(),loads={}
  let length=0,count=0,load=0
  for(const k of keys){
   const el=byKey.get(k)
   seen.add(k);ids.add(el.id)
   const own=Number(el.load)||0
   load+=own;count+=open.get(k)||0
   if(el.family)loads[el.id]=(loads[el.id]||0)+own
   if(el.b)length+=Math.hypot(el.a[0]-el.b[0],el.a[1]-el.b[1],pipeDrop(el))
   for(const next of adjacency.get(k))keys.add(next)
  }
  components.push([...keys].map(k=>byKey.get(k)))
  nets.push({name:n.system,level:n.l,domain:n.domain,ids:[...ids],load,length,open:count,...(Object.keys(loads).length?{connectorLoads:loads}:{})})
 }
 return {edges,links,unconnected,nets,adjacency,components,byKey}
}
