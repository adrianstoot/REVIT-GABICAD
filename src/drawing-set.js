import {PDFDocument,StandardFonts,rgb} from 'pdf-lib'
import {newLayout,port,titleOf} from './sheet-data.js'
import {len} from './model.js'
export async function createDrawingSet(d,v){
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica)
 const unit=72/25.4,ink=rgb(.08,.14,.19)
 d.views={}
 const W=v.ancho,H=v.fondo,T=v.espesor,Z=v.altura
 const views=[
  ['A101','Planta acotada','p0',v.escalaPlanta],
  ['A201','Sección longitudinal','section',v.escalaSeccion],
  ['A202','Sección transversal','section',v.escalaSeccion],
  ['A501','Detalle de esquina','drafting',v.escalaDetalle]
 ]
 for(const [i,[num,title,base,n]] of views.entries()){
  if(n<1||n>500)throw Error('Escala de impresión no válida.')
  const layout=newLayout(num,title),key='dv'+i
  layout.paper='A1'
  const view={base,name:title,scale:'1 : '+n}
  if(base==='section')Object.assign(view,i===1?{cutA:[-1,H/2],cutB:[W+1,H/2],farClip:H}:{cutA:[W/2,-1],cutB:[W/2,H+1],farClip:W})
  d.views[key]=view;layout.ports.push(port(key,420,277,1))
  d.views[i?'sh'+i:'sheet']={base:'sheet',layout,name:titleOf(layout)}
  const p=pdf.addPage([841*unit,594*unit]),s=1000/n
  const txt=(a,x,y,size=12)=>p.drawText(String(a),{x:x*unit,y:y*unit,font,size,color:ink})
  function line(a,b,c,e,t=.32){p.drawLine({start:{x:a*unit,y:b*unit},end:{x:c*unit,y:e*unit},color:ink,thickness:t*unit})}
  function box(x,y,w,h,fill=false){p.drawRectangle({x:x*unit,y:y*unit,width:w*unit,height:h*unit,borderColor:ink,borderWidth:.32*unit,...(fill?{color:rgb(.9,.92,.94)}:{})})}
  box(12,12,817,570);box(12,12,817,35)
  txt('GABI    /    '+d.name,21,26,18);txt(title,330,26,19);txt('1 : '+n,680,26,18);txt(num,775,26,22)
  const w=(i===3?1.5:i===2?H:W)*s,h=(i===3?1.5:i===0?H:Z)*s,x=(841-w)/2,y=311-h/2,t=T*s
  if(w+t>743||h+t>440)throw Error('La escala indicada no cabe en A1.')
  const dim=(a,b,c,label)=>{line(a,b,c,b);for(const q of [a,c]){line(q,b-3,q,b+3);line(q-1,b-1,q+1,b+1)}txt(label,(a+c)/2-5,b+3)}
  if(i===0){
   for(const e of d.items.filter(e=>e.k==='wall')){
    const [a,b]=e.a,[c,f]=e.b
    box(x+Math.min(a,c)*s-t/2,y+h-Math.max(b,f)*s-t/2,Math.abs(c-a)*s+t,Math.abs(f-b)*s+t,true)
   }
   dim(x,y-13,x+w,W+' m')
   line(x-12,y,x-12,y+h);txt(H+' m',x-31,y+h*.5)
   for(let j=0;j<20;j++){line(x+w*j/20,y+h/2,x+w*(j+.55)/20,y+h/2,.2);line(x+w/2,y+h*j/20,x+w/2,y+h*(j+.55)/20,.2)}
   txt('A201',x+w+5,y+h/2);txt('A202',x+w/2,y+h+6)
  }else if(i<3){
   line(x-6,y,x+w+6,y)
   for(const e of d.items.filter(e=>e.k==='wall')){
    const k=i===1?1:0,c=i===1?H/2:W/2
    if(e.a[k]===e.b[k]||c<Math.min(e.a[k],e.b[k])||c>Math.max(e.a[k],e.b[k]))continue
    box(x+e.a[1-k]*s-t/2,y,t,h,true)
   }
   dim(x,y-14,x+w,(i===1?W:H)+' m');txt('Altura '+Z+' m',x+w+5,y+h)
  }else{
   const cr=d.items.filter(e=>e.k==='wall'&&[e.a,e.b].some(p=>p.every(a=>Math.abs(a)<.03)))
   if(cr.length!==2)throw Error('Falta el encuentro ortogonal del detalle.')
   view.detailOf=cr.map(e=>e.id)
   box(x,y,w,t,true);box(x,y+t,t,h-t,true)
   for(let j=t;j<w;j+=3)line(x+j-t,y,x+j,y+t,.15)
   for(let j=t;j<h-t;j+=3)line(x,y+j,x+t,y+j+t,.15)
   dim(x,y-12,x+t,Math.round(T*1000)+' mm')
   txt('Encuentro en planta  /  '+cr[0].mat,x+1.5*t,y+h*.6)
  }
  view.drawingBounds=[x,y,w,h]
 }
 return pdf.save({useObjectStreams:false})
}

