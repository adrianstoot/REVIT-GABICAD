import {make,dist} from './model.js'

// Model-space coordinates in GABI are X and -Y. Keep provenance on every editable chord.
const units={1:.0254,2:.3048,3:1609.344,4:.001,5:.01,6:1,7:1000,8:2.54e-8,9:2.54e-5,10:.9144,11:1e-10,12:1e-9,13:1e-6,14:.1,15:10,16:100,21:1200/3937}
const TAU=2*Math.PI
export function readModelSpace(src,l){
 const rows=src.replace(/^\uFEFF/,'').split(/\r?\n/),out=[],unknown=new Map()
 let scale=1,kind='',fields={},poly=[],section='',count=0
 function flush(){
  if(section!=='ENTITIES'||!kind||kind==='SECTION'||fields[67]==='1'||/^(\*Paper_Space|Layout)/i.test(fields[410]||''))return
  const xy=(x,y)=>[+x*scale,-y*scale],z=(+(fields[30]??fields[38])||0)*scale
  const properties={mark:fields[8]||'0',cadKind:kind,cadHandle:fields[5],off:z}
  function put(k,data){
   if(out.length>=200000)throw Error('El dibujo supera el límite local de 200 000 primitivas.')
   out.push(make(k,l,{...properties,...data}))
  }
  function line(a,b,opts={}){
   if(![...a,...b].every(Number.isFinite))throw Error('Coordenadas CAD incompletas.')
   if(dist(a,b)>1e-6)put('line',{a,b,...opts})
  }
  function arc(c,r,start,sweep){
   if(!(r>0&&[...c,r,start,sweep].every(Number.isFinite)))throw Error('Arco CAD incorrecto.')
   const n=Math.max(2,Math.min(4096,Math.ceil(Math.abs(sweep)/Math.min(Math.PI/12,2*Math.acos(Math.max(-1,1-.0005/r))))))
   const at=t=>[c[0]+r*Math.cos(t),c[1]-r*Math.sin(t)]
   const cadArc={c,r,start,sweep}
   for(let i=0;i<n;i++)line(at(start+sweep*i/n),at(start+sweep*(i+1)/n),{cadArc})
  }
  const a=xy(fields[10],fields[20])
  if(kind==='LINE')line(a,xy(fields[11],fields[21]),{cadEndZ:fields[31]==null?z:+fields[31]*scale})
  else if(kind==='LWPOLYLINE'){
   const n=poly.length
   for(let i=0;i<n-1+(Number(fields[70])&1);i++){
    const {p,b}=poly[i],q=poly[(i+1)%n].p
    if(!b||dist(p,q)<1e-7){line(p,q);continue}
    const f=(1-b*b)/(4*b),c=[(p[0]+q[0])/2+(q[1]-p[1])*f,(p[1]+q[1])/2-(q[0]-p[0])*f]
    arc(c,dist(c,p),Math.atan2(c[1]-p[1],p[0]-c[0]),4*Math.atan(b))
   }
  }else if(kind==='CIRCLE'||kind==='ARC'){
   const start=(+fields[50]||0)*Math.PI/180
   arc(a,+fields[40]*scale,start,kind==='CIRCLE'?TAU:((+fields[51]*Math.PI/180-start)%TAU+TAU)%TAU)
  }else if(['TEXT','MTEXT'].includes(kind)&&a.every(Number.isFinite)){
   put('text',{a,label:((fields[3]||'')+(fields[1]||'')).replace(/\\P/g,'\n'),rot:-(+fields[50]||0)*Math.PI/180,h:+fields[40]*scale||.2})
  }else unknown.set(kind,(unknown.get(kind)||0)+1)
 }
 for(let i=0;i<rows.length-1;i+=2){
  let code=rows[i].trim(),v=rows[i+1].trim()
  if(code==='0'){
   flush();kind=v;fields={};poly=[]
   if(kind==='ENDSEC'||kind==='EOF')section=''
   if(++count>1000000)throw Error('Demasiados registros CAD.')
  }else if(kind==='SECTION'&&code==='2'&&!section)section=v
  else if(code==='9'&&v==='$INSUNITS')scale=units[+rows[i+3]]||1
  else if(kind==='LWPOLYLINE'&&code==='10')poly.push({p:[+v*scale,NaN]})
  else if(kind==='LWPOLYLINE'&&code==='20'&&poly.length)poly.at(-1).p[1]=-v*scale
  else if(kind==='LWPOLYLINE'&&code==='42'&&poly.length)poly.at(-1).b=+v
  else fields[code]=code==='3'?(fields[code]||'')+v:v
 }
 flush()
 if(!out.length)throw Error('El modelo CAD no contiene líneas, polilíneas, arcos, círculos ni textos compatibles.')
 if(unknown.size)out.ignored=[...unknown].map(([n,k])=>n+' × '+k).join(', ')
 return out
}
