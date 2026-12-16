// Local axes follow the same coordinate system as scene.part. All geometry uses metres.
export const layouts=['Individual','Número fijo','Separación máxima','Número con separación','Separación libre mínima','Separación personalizada']
export const barDefaults={cover:30,diameter:12,mass:.888,layout:layouts[2],spacing:200,count:4,formula:'2x100; ?x200; 2x100',face:'Primera',direction:'Principal'}
export const hosts=['wall','floor','column','beam','footing']
export const acceptsBars=e=>hosts.includes(e?.k)&&(e.layers?e.layers.some(l=>l.t&&l.mat==='Hormigón'):e.mat==='Hormigón')
const sum=arr=>arr.reduce((a,b)=>a+b,0)
const check=(condition,message)=>{if(!condition)throw Error(message)}
export function validateBar(r){
 check(r&&Number.isFinite(r.cover)&&r.cover>=0&&r.cover<=500,'El recubrimiento debe estar entre 0 y 500 mm.')
 check(Number.isFinite(r.diameter)&&r.diameter>=2&&r.diameter<=100&&Number.isFinite(r.mass)&&r.mass>0&&r.mass<1000,'Revise el diámetro y la masa por metro.')
 check(Number.isInteger(r.count)&&r.count>0&&r.count<=1000&&Number.isFinite(r.spacing)&&r.spacing>0,'Revise la separación y el número de barras (1–1000).')
 check(layouts.includes(r.layout)&&['Primera','Segunda','Ambas'].includes(r.face)&&['Principal','Transversal','Ambas'].includes(r.direction)&&typeof r.formula==='string'&&r.formula.length<=512,'Configuración de armadura no válida.')
}
// Variable groups take the remainder. Each group only generates full intervals.
// Supports both ';' and '+' separators (Revit 2027 variable spacing syntax, e.g. "3x100 + ?x200 + 3x100").
function custom(formula,length,flip=false){
 const tokens=formula.replace(/\s|mm/gi,'').replaceAll(',','.').split(/[;+]/).filter(Boolean)
 if(flip)tokens.reverse()
 let variable=null,defined=0
 const sets=tokens.map((str,i)=>{
  const t=str.match(/^(\?|\d+(?:\.\d+)?%?)(x|@)(\d+(?:\.\d+)?)$/i)
  check(t&&+t[3]>0,'Fórmula en mm. Ejemplo 2x100; ?x200; 2x100 o 3x100 + ?x200')
  const s=+t[3],n=t[1]
  if(n==='?'){
   check(variable===null,'Use una sola parte variable.')
   variable=i;return {s,size:0}
  }
  const multiple=t[2]!=='@',percent=n.endsWith('%')
  check(!multiple||Number.isInteger(+n),'Use un número entero de intervalos con x.')
  const size=multiple?+n*s:percent?parseFloat(n)*length/100:+n
  check(size>0,'Los intervalos deben ser positivos.')
  defined+=size
  return {s,size}
 })
 check(defined<=length+1e-6,'La fórmula supera la longitud disponible.')
 if(variable!==null)sets[variable].size=length-defined
 let offset=0
 const arr=[0]
 for(const {s,size} of sets){
  const count=Math.floor((size+1e-6)/s)
  check(count+arr.length<=1000,'El conjunto supera las 1000 posiciones.')
  for(let i=1;i<=count;i++)arr.push(offset+i*s)
  offset+=size
 }
 return arr
}
export function distribution(r,width){
 validateBar(r)
 const L=width*1000
 check(L>=-1e-6,'La sección es insuficiente para el diámetro y el recubrimiento.')
 const rule=layouts.indexOf(r.layout)
 const n=rule===0?1:rule===2?Math.ceil(L/r.spacing-1e-9)+1:rule===4?Math.floor(L/(r.spacing+r.diameter)+1e-9)+1:r.count
 check(rule===5||n<=1000,'El conjunto supera las 1000 posiciones.')
 const gap=rule===3?r.spacing:n===1?0:L/(n-1)
 const pos=rule===5?custom(r.formula,L,!!r.flipLayout):Array.from({length:n},(_,i)=>n===1?L/2:i*gap)
 if(r.flipLayout&&rule!==5&&pos.length>1)return pos.map(x=>(L-x)/1000).reverse()
 check(pos.at(-1)<=L+1e-6,'La distribución no cabe en el anfitrión.')
 check(pos.every((x,i)=>!i||x-pos[i-1]>=r.diameter-1e-6),'Las barras se solapan. Revise las separaciones.')
 return pos.map(x=>x/1000)
}
export function reinforcement(d,e,r=e.bars){
 check(acceptsBars(e),'Elija un muro, suelo, pilar, viga o zapata de hormigón.')
 validateBar(r)
 const wall=e.k==='wall',upright=wall||e.k==='column',slab=e.k==='floor'
 const length=slab?Math.abs(e.b[0]-e.a[0]):e.b?Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]):e.w
 const width=slab?Math.abs(e.b[1]-e.a[1]):e.w
 const u=length,v=upright?e.h:width
 let depth=upright?width:e.h,offset=upright?-width/2:0
 if(e.layers){
  const concrete=e.layers.findIndex(l=>l.mat==='Hormigón'&&l.t)
  depth=e.layers[concrete].t
  const prior=sum(e.layers.slice(0,concrete).map(l=>l.t))
  offset=wall?offset+prior:e.h-prior-depth
 }
 const rad=r.diameter/2000,cover=r.cover/1000,edge=cover+rad
 const faces=r.face==='Ambas'?[0,1]:[r.face==='Primera'?0:1]
 const axes=r.direction==='Ambas'?[0,1]:[r.direction==='Principal'?0:1]
 check(Math.min(u,v)>=2*edge&&depth>=2*cover+2*rad*faces.length*axes.length-1e-8,'El recubrimiento y las barras no caben en la sección de hormigón.')
 const holes=[]
 if(wall){
  for(const o of d.items)if(o.host===e.id)holes.push([o.t-o.w/2,o.off,o.t+o.w/2,o.off+o.h])
 }else if(slab){
  const x=Math.min(e.a[0],e.b[0]),z=Math.min(e.a[1],e.b[1]),y=d.levels[e.l].y+e.off
  for(const o of d.items)if(o.k==='shaft'){
   const base=d.levels[o.l].y+o.off
   if(base+o.h<=y+.0001||base>=y+e.h-.0001)continue
   holes.push([Math.min(o.a[0],o.b[0])-x,Math.min(o.a[1],o.b[1])-z,Math.max(o.a[0],o.b[0])-x,Math.max(o.a[1],o.b[1])-z])
  }
 }
 const bars=[],spacings=[]
 let total=0
 for(const [index,axis] of axes.entries()){
  const along=axis?v:u,across=axis?u:v
  const positions=distribution(r,across-2*edge)
  for(let i=1;i<positions.length;i++)spacings.push(positions[i]-positions[i-1])
  for(const side of faces){
   const q=edge+index*2*rad,w=offset+(side?depth-q:q)
   const xyz=([a,b])=>upright?[a-u/2,b,w]:[a-u/2,w,b-v/2]
   for(const at of positions){
    const t=at+edge
    let spans=[[cover,along-cover]]
    for(const hole of holes){
     if(t<=hole[1-axis]-edge||t>=hole[3-axis]+edge)continue
     const lo=hole[axis]-cover,hi=hole[axis+2]+cover
     spans=spans.flatMap(([a,b])=>[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([a,b])=>b-a>=2*rad-1e-8))
    }
    for(const [a,b] of spans){
     const first=axis?[t,a]:[a,t],last=axis?[t,b]:[b,t]
     bars.push({a:xyz(first),b:xyz(last),first,last,side,axis,length:b-a})
     total+=b-a
     check(bars.length<=4000,'Reduzca el número de barras por anfitrión.')
    }
   }
  }
 }
 check(bars.length>0,'No hay espacio libre para las barras.')
 return {u,v,depth,holes,bars,rad,total,count:bars.length,mass:total*r.mass,spacings}
}
