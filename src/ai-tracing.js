import {deferNetwork} from './ai-elevation.js'
import {spatialSolve} from './ai-spatial.js'
import {buildImageNetwork} from './ai-routing.js'
// Axes in pixels. Only the local OCR provides measured lengths.
import {identifyComponents} from './ai-neural.js'
import {make,add,blank,validate} from './model.js'
import {bindProject,syncProjectLinks} from './ai-project.js'
const round=n=>+n.toFixed(4)
function strokes(r,colour,dir,min,gap=2){
 const n=dir===0?r.w:r.h,m=dir===0?r.h:dir===1?r.w:r.w+r.h
 const groups=[]
 for(let j=0;j<m;j++){
  const line=[]
  for(let i=0;i<n;i++){
   const x=dir===0?i:dir===1?j:dir===2?j+i-r.h:j-i,y=dir===0?j:i
   if(x<0||x>=r.w||r.ink[y*r.w+x]!==colour)continue
   if(!line.length||i-line.at(-1).b>gap+1)line.push({a:i,b:i,hits:1})
   else{line.at(-1).b=i;line.at(-1).hits++}
  }
  for(const seg of line){
   if(seg.b-seg.a<min||seg.hits<(seg.b-seg.a)*.67)continue
   const prev=groups.findLast(g=>g.last===j-1&&Math.min(g.b,seg.b)-Math.max(g.a,seg.a)>.7*Math.min(seg.b-seg.a,g.b-g.a))
   if(prev){prev.last=j;prev.samples.push(seg);continue}
   groups.push({...seg,samples:[seg],start:j,last:j})
  }
 }
 return groups.map(g=>{
  const median=k=>g.samples.map(t=>t[k]).sort((a,b)=>a-b)[Math.floor(g.samples.length/2)]
  const a=median('a'),b=median('b'),c=(g.last+g.start)/2
  const p=t=>dir===0?[t,c]:dir===1?[c,t]:dir===2?[c+t-r.h,t]:[c-t,t]
  return {a,b,c,dir,t:g.last-g.start+1,p:p(a),q:p(b)}
 }).sort((u,v)=>v.b-v.a-(u.b-u.a))
}
function detect(r,v){
 const unit=Math.min(r.w,r.h)
 const hz=strokes(r,1,0,unit*.032,6),vz=strokes(r,1,1,unit*.032,6)
 const big=hz.filter(g=>g.b-g.a>r.w*.35&&g.b-g.a<r.w*.9&&g.c<r.h*.45).sort((a,b)=>a.c-b.c)[0]
 if(!big)throw Error('No distingo la cota superior. Comprueba que se vea completa.')
 const side=vz.filter(g=>g.c>big.b&&g.c<big.b+unit*.15&&g.a>big.c&&Math.abs((g.b-g.a)/(big.b-big.a)-v.fondo/v.ancho)<.045).at(-1)
 if(!side)throw Error('No puedo emparejar las cotas exteriores. Verifica la orientación y legibilidad del dibujo.')
 const rect=[big.a,side.a,big.b,side.b],walls=[]
 const allowed=([x,y])=>x>=rect[0]-unit*.024&&x<=rect[2]+unit*.024&&y>=rect[1]-unit*.024&&y<=rect[3]+unit*.024
 for(const lines of [hz,vz,strokes(r,1,2,unit*.09),strokes(r,1,3,unit*.09)]){
  const used=new Set()
  for(const g of lines){
   if(!allowed(g.p)||!allowed(g.q)||used.has(g))continue
   const h=lines.filter(o=>!used.has(o)&&o!==g&&Math.abs(o.c-g.c)>=unit*.004&&Math.abs(o.c-g.c)<=unit*.023&&Math.min(g.b,o.b)-Math.max(g.a,o.a)>Math.min(g.b-g.a,o.b-o.a)*.7).sort((u,w)=>Math.abs(u.c-g.c)-Math.abs(w.c-g.c))[0]
   if(!h)continue
   const mid=k=>{
    if(g.dir>1)return [0,1].map(i=>(g[k][i]+h[k][i])/2)
    const s=k==='p'?'a':'b',cut=k==='p'?Math.max:Math.min
    const l=Math.abs(g[s]-h[s])<unit*.025?(g[s]+h[s])/2:cut(g[s],h[s])
    return g.dir===0?[l,(g.c+h.c)/2]:[(g.c+h.c)/2,l]
   }
   walls.push([mid('p'),mid('q'),Math.abs(g.c-h.c)/(g.dir>1?Math.SQRT2:1)])
   used.add(g);used.add(h)
  }
 }
 const networks=[]
 for(const [color,name] of [[2,'red'],[3,'yellow'],[4,'blue']])for(const dir of [0,1,2,3]){
  for(const g of strokes(r,color,dir,unit*(color===4?.035:.042),color===4?12:4)){
   if(g.t<(color===4?1:3))continue
   networks.push([name,g.p,g.q,g.t/(dir>1?Math.SQRT2:1)])
  }
 }
 return {rect,walls,networks}
}
export function installationsDrawing(r,v,prediction){
 const source=identifyComponents(detect(r,v),prediction,r,v)
 const [x0,y0,x1,y1]=source.rect
 if(![x0,y0,x1,y1].every(Number.isFinite)||x1<=x0||y1<=y0||Math.abs((x1-x0)/(y1-y0)/(v.ancho/v.fondo)-1)>.09)throw Error('La relación de las cotas no coincide con la planta.')
 const sx=v.ancho/(x1-x0),sy=v.fondo/(y1-y0),pix=(sx+sy)/2
 const point=p=>{if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('Vértice de imagen no válido.');return [round((p[0]-x0)*sx),round((p[1]-y0)*sy)]}
 const d=blank('Reconstrucción · lectura automática')
 const h=3
 d.levels=[{name:'Nivel 1',y:0},{name:'Nivel superior provisional',y:h}]
 d.info={...d.info,direccion:'Referencia gráfica. Pendiente de comprobación en obra.'}
 d.survey={readings:v,rect:source.rect,raster:[r.w,r.h],source:prediction?'Lectura visual y segmentación neuronal':'Detección automática de trazos',prediction:source.prediction,modelSHA256:prediction?.sha256,heightAssumed:h,notes:'Nivel superior provisional. Espesores deducidos del dibujo. Sistemas sin verificar, diámetros y cotas de instalación provisionales.'}
 const put=(k,p,o={})=>add(d,make(k,0,{a:point(p),...o}))
 const line=(k,p,q,o)=>put(k,p,{b:point(q),...o})
 if(!source.walls?.length||source.walls.length>900||source.networks.length>1500)throw Error('Revisa la cantidad de trazos detectados.')
 const hosts=source.walls.map(([a,b,w,tag])=>line('wall',a,b,{w:round(pix*w),h,topLevel:1,type:(tag||'Muro')+' · '+Math.round(w*pix*1000)+' mm',mat:'Enlucido blanco'}))
 for(const [index,c,width,flip,hand,kind='door'] of source.openings||[]){
  const wall=hosts[index],t=Math.hypot(...point(c).map((v,i)=>v-wall.a[i]))
  put(kind,c,{host:wall.id,t,off:kind==='window'?.9:0,h:kind==='window'?1.3:2.1,w:round(width*pix),flipFace:!!flip,flipHand:!!hand})
 }
 if(v.escala)d.views.p0={...d.views.p0,scale:'1 : '+v.escala}
 if(source.boundary){
  put('floor',[x0,y0],{b:[v.ancho,v.fondo],poly:source.boundary.map(point),h:.18,off:-.18,mat:'Hormigón',type:'Solera · provisional'})
 }
 for(const [name,poly,label] of source.zones||[]){
  const a=poly.map(point),xs=a.map(p=>p[0]),ys=a.map(p=>p[1])
  put('room',poly[0],{a:[Math.min(...xs),Math.min(...ys)],b:[Math.max(...xs),Math.max(...ys)],poly:a,h,topLevel:1,label,roomName:name})
 }
 for(const [k,p,q,w,tag,angle] of source.components||[]){
  if(!['column','stairs','plumbing','sanitary','gutter','rail','beam','floor','detail','text','riser','device','shaft','symbol'].includes(k))throw Error('Categoría de imagen no admitida.')
  const props={type:tag,w:round(w*pix),rot:(angle||0)*Math.PI/180}
  if(q)props.b=point(q)
  if(k==='stairs')Object.assign(props,{h,topLevel:1,stairShape:'En U',stairTurn:'Derecha',stairStringer:'Losa armada',stairBalusters:true})
  if(k==='column')Object.assign(props,{h,topLevel:1})
  if(k==='text'||k==='symbol')props.label=k==='text'?tag:'?'
  if(k==='rail')props.h=1.05
  if(k==='gutter')Object.assign(props,{off:0,h:.035})
  if(k==='floor')Object.assign(props,{off:0,h:.05})
  put(k,p,props)
 }
 validate(d)
 spatialSolve(d)
 buildImageNetwork(d,source,r,point)
 deferNetwork(d)
 d.survey.network.marks=source.marks||[]
 for(const m of source.marks||[]){
  const [x,y,u,v]=m.rect,a=point([x,y]),b=point([u,v]),long=Math.max(b[0]-a[0],b[1]-a[1])
  const w=Math.min(b[0]-a[0],b[1]-a[1]),p=point([(x+u)/2,(y+v)/2])
  add(d,make('symbol',0,{a:p,w,h:.01,label:'',surveyMark:m.shape,markLength:long,rot:v-y>u-x?Math.PI/2:0,
   type:m.shape==='box'?'Posible registro · revisar':m.unresolved?'Bordes paralelos · revisar':'Posible canaleta · revisar'}))
 }
 const gap=Math.min(v.ancho,v.fondo)*.065
 line('dim',[x0,y0-gap/sy],[x1,y0-gap/sy])
 line('dim',[x1+gap/sx,y0],[x1+gap/sx,y1])
 validate(d)
 d.bimControl={version:1,kind:'instalaciones',estimated:{}}
 bindProject(d);syncProjectLinks(d)
 return {d,source}
}

