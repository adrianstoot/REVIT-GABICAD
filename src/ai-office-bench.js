// Blind QA. This module is never imported by the agent, raster tracer or document engine.
// Generate CAD specimens at varying page scales. Only the flattened image reaches the model.
import {blank,validate,add,make,len,along} from './model.js'
import {sheetKeys} from './sheet-data.js'
import {inventory} from './delivery.js'
import {connections,pipeDrop} from './services.js'
import {buildBRepCurvedWall3D,getElementBRepMeta} from './brep-kernel.js'
import {DoubleSide,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {unzipSync,strFromU8} from 'fflate'
import {PDFDocument} from 'pdf-lib'
const tasks=[
 ['Arquitectura','Recrea exactamente la planta del plano acotado adjunto y después levántala en volumen. Conserva los tabiques y espesores.'],
 ['Documentación','Reproduce la planta de la imagen y crea todos los planos organizados en PDF vectorial, incluyendo secciones y detalles constructivos a escala.'],
 ['Muro curvo','Crea el hueco rectangular del alzado adjunto en el muro curvo seleccionado. Conserva la curvatura y usa el desarrollo acotado.'],
 ['Estructura','Levanta la retícula de pilares del plano. Une apoyos consecutivos con vigas y añade una zapata centrada bajo cada apoyo.'],
 ['Saneamiento','Traza el colector de saneamiento de la imagen desde el extremo izquierdo, con su pendiente, diámetro y codos conectados.'],
 ['Obra civil','Modela el depósito de hormigón del plano con los tabiques interiores y la losa de fondo bajo los muros.'],
 ['Estimación','Reconstruye la planta del plano, levántala y exporta el presupuesto medido en formato de intercambio de costes con precios orientativos.'],
 ['Metadatos','Convierte el plano en muros con parámetros de tipo y ejemplar, conserva sus identificadores y entrega la ficha de elementos en Excel.'],
 ['Edificio','Levanta todas las plantas superpuestas del edificio según la imagen y vincula la altura de los muros a los niveles.'],
 ['Digitalización','Dibuja la planta acotada del escaneo adjunto y reconstruye su volumen. Respeta las alineaciones interiores y las cotas exteriores.']
]
const close=(a,b,t=.025)=>Number.isFinite(a)&&Math.abs(a-b)<=t
const pt=(p,q)=>p&&q&&close(p[0],q[0])&&close(p[1],q[1])
const edge=(e,[a,b])=>!!(pt(e.a,a)&&pt(e.b,b)||pt(e.a,b)&&pt(e.b,a))
const N=x=>+x.toFixed(3)
const eq=(a,b)=>close(a,b,.0001)
const req=(pass,label)=>{if(!pass)throw Error(label)}
function fixture(type,i){
 const W=N(8+((type*9+i*7)%29)*.25),H=N(5+((i*3+type*5)%17)*.25)
 const Z=[3,3.2,2.8,3.6,4,3.1,3.4,2.9,3.5,4.2][(i+type)%10],T=[.2,.25,.15,.3,.18][(type+2*i)%5]
 const dim={ancho:W,fondo:H,altura:Z,espesor:T}
 const A=N(W*[.25,.4,.55,.65,.32][i%5]),B=N(H*[.35,.6,.48,.28,.7][(i+type)%5])
 const lines=[],points=[]
 const seg=(x,y,u,v)=>lines.push([[x,y],[u,v]])
 const path=(...pts)=>pts.slice(1).forEach((p,j)=>seg(...pts[j],...p))
 if(type===2){
  const [ancho,alto,antepecho,centro]=[[1,1,1,4],[1.2,.9,1.1,3],[.8,1.5,.7,5],[1.6,.8,1.4,3.6],[.6,.6,1.5,2.8],[1.5,1.25,.9,4.8],[.9,2.1,0,3.5],[1.3,1.3,.75,5.2],[1.8,1,.95,4.1],[1.1,.7,1.8,5.6]][i]
  return {dim:{ancho,alto,antepecho,centro},type,i,W:8,H:3,lines,points}
 }
 if(type===3){
  delete dim.espesor;dim.lado=[.3,.4,.45,.35][i%4]
  const cols=[3,4,4,3,5,4,5,3,4,5][i],rows=[2,2,3,4,3,4,2,3,3,4][i]
  for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
   const a=[N(W*x/(cols-1)),N(H*y/(rows-1))];points.push(a)
   if(x)lines.push([points.at(-1-rows),a])
   if(y)lines.push([points.at(-2),a])
  }
 }else if(type===4){
  delete dim.altura;delete dim.espesor;dim.diametro=[.11,.16,.2,.125,.25][i%5];dim.pendiente=[1,1.5,2,2.5,3][(i+2)%5]
  const paths=[
   [[0,0],[W,0],[W,H]],[[0,H],[A,H],[A,0],[W,0]],[[0,0],[A,0],[A,H],[W,H],[W,B]],
   [[0,0],[0,B],[A,B],[A,H],[W,H]],[[0,H],[0,0],[W,0],[W,H]],[[0,0],[A,0],[A,B],[W,B],[W,H]],
   [[0,H],[A,H],[A,B],[0,B],[0,0],[W,0]],[[0,B],[A,B],[A,H],[W,H],[W,0]],
   [[0,0],[W,0],[W,B],[A,B],[A,H],[W,H]],[[0,H],[A,H],[A,0],[W,0],[W,B]]
  ]
  path(...paths[i])
 }else{
  if(type===1)Object.assign(dim,{escalaPlanta:i%2?100:50,escalaSeccion:i%3?50:100,escalaDetalle:i%2?10:20})
  if(type===8)dim.plantas=2+i%4
  const p=type===5?i%6:i
  if(p<6){
   path([0,0],[W,0],[W,H],[0,H],[0,0])
   if(p===1||p===3||p===5)seg(A,0,A,H)
   if(p===2)seg(0,B,W,B)
   if(p===3)seg(A,B,W,B)
   if(p===4){seg(0,B,W,B);seg(A,0,A,B)}
   if(p===5){seg(0,B,A,B);seg(A,H/2,W,H/2)}
  }else if(p===6)path([0,0],[W,0],[W,B],[A,B],[A,H],[0,H],[0,0])
  else if(p===7)path([0,0],[W,0],[W,H],[A,H],[A,B],[0,B],[0,0])
  else if(p===8)path([0,0],[W,0],[W,H],[W*.78,H],[W*.78,B],[W*.27,B],[W*.27,H],[0,H],[0,0])
  else {path([0,0],[A,0],[A,B],[W,B],[W,H],[0,H],[0,0]);seg(0,B,A,B)}
 }
 return {dim,type,i,W,H,lines,points}
}
function render(f){
 const {dim:v,type,i,W,H,lines,points}=f
 const c=document.createElement('canvas');c.width=1280;c.height=880
 const g=c.getContext('2d')
 g.fillStyle=type===9?'#f4f2ee':'#fff';g.fillRect(0,0,c.width,c.height)
 const scale=Math.min((940-i*9)/W,(507-i*5)/H),x=(1280-W*scale)/2+10+i*2,y=(720-H*scale)/2+15
 const X=n=>x+scale*n,Y=n=>y+scale*n
 function line(x,y,u,v,t=1,c='#697d8b'){g.beginPath();g.strokeStyle=c;g.lineWidth=t;g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 function label(a,x,y,n=26,align='center'){g.fillStyle='#192e43';g.textAlign=align;g.font='600 '+n+'px Segoe UI, sans-serif';g.fillText(a,x,y)}
 function horiz(a,b,y,txt,size=28){
  line(a,y,b,y,1.6);for(const q of [a,b]){line(q,y-9,q,y+12);line(q-6,y+6,q+6,y-6,2)}
  label(txt,(a+b)/2,y-9,size)
 }
 function vert(a,b,x,txt,size=28){
  line(x,a,x,b,1.6);for(const q of [a,b]){line(x-9,q,x+9,q);line(x-6,q+6,x+6,q-6,2)}
  g.save();g.translate(x-10,(a+b)/2);g.rotate(-Math.PI/2);label(txt,0,0,size);g.restore()
 }
 g.strokeStyle='#84949f';g.strokeRect(17,17,1246,846)
 label(type===2?'ALZADO DESARROLLADO':type===3?'EJES ESTRUCTURALES':type===4?'RED EN PLANTA':'PLANTA DE REPLANTEO',38,49,19,'left')
 label('COTAS EN METROS',1240,49,18,'right')
 const thick=type===9?10+i%6:14
 if(type===2){
  g.fillStyle='#d2dae0';g.fillRect(x,y,W*scale,H*scale)
  const l=X(v.centro-v.ancho/2),r=X(v.centro+v.ancho/2),b=Y(H-v.antepecho),t=b-v.alto*scale
  g.fillStyle='#fff';g.fillRect(l,t,r-l,b-t)
  g.lineWidth=3;g.strokeStyle='#132838';g.strokeRect(x,y,W*scale,H*scale);g.strokeRect(l,t,r-l,b-t)
  line(l,t,l,y-55);line(r,t,r,y-55);horiz(l,r,y-40,v.ancho.toFixed(2))
  vert(t,b,r+46,v.alto.toFixed(2));line(r,t,r+58,t);line(r,b,r+58,b)
  if(v.antepecho)vert(b,Y(H),r+104,v.antepecho.toFixed(2),22)
  line(X(v.centro),y-6,X(v.centro),Y(H)+78);line(x,Y(H),x,Y(H)+78)
  horiz(x,X(v.centro),Y(H)+64,'Centro '+v.centro.toFixed(2))
  label('Antepecho '+v.antepecho.toFixed(2)+' m',650,794,28)
 }else{
  for(const z of [0,H])line(x-83,Y(z),x,Y(z))
  for(const a of [0,W])line(X(a),y-55,X(a),y)
  horiz(x,X(W),y-46,W.toFixed(2));vert(y,Y(H),x-70,H.toFixed(2))
  const coords=k=>[...new Set(lines.flat().map(p=>p[k]))].sort((a,b)=>a-b)
  const ax=coords(0),az=coords(1)
  if(ax.length>2)ax.slice(1).forEach((v,j)=>horiz(X(ax[j]),X(v),Y(H)+48,(v-ax[j]).toFixed(3),18))
  if(az.length>2)az.slice(1).forEach((v,j)=>vert(Y(az[j]),Y(v),X(W)+54,(v-az[j]).toFixed(3),18))
  for(const [a,b] of lines)line(X(a[0]),Y(a[1]),X(b[0]),Y(b[1]),type===3?1:thick,type===3?'#98a9af':type===4?'#164479':'#1c2834')
  for(const p of points){g.fillStyle='#122131';g.fillRect(X(p[0])-11,Y(p[1])-11,22,22)}
  line(17,730,1263,730)
  label(type===4?'Diámetro '+v.diametro+' m':'Altura '+v.altura+' m',254,776,28)
  label(type===4?'Pendiente '+v.pendiente+' %':type===3?'Lado '+v.lado+' m':'Espesor '+v.espesor+' m',632,776,28)
  if(type===8)label('Plantas '+v.plantas,1010,776,28)
  if(type===1)label('Planta 1:'+v.escalaPlanta+'      Sección 1:'+v.escalaSeccion+'      Detalle 1:'+v.escalaDetalle,640,833,24)
  else label('MEDIR POR EJES     /     COTAS GENERALES Y PARCIALES',644,834,17)
 }
 if(type===9){
  let seed=1421+i
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  g.fillStyle='#1f2c3a55'
  for(let j=0;j<6200;j++)g.fillRect(random()*1280,random()*880,random()*2,random()*2)
 }
 return type===9?c.toDataURL('image/jpeg',.65+i*.025):c.toDataURL('image/png')
}


function inspectHole(d,before,v){
 const w=d.items.find(e=>e.k==='wall'),o=d.items.find(e=>e.k==='opening')
 req(d.items.length===2&&o?.host===w.id&&JSON.stringify(w)===JSON.stringify(before.items[0]),'Cambió el anfitrión o falta el hueco')
 req(eq(o.w,v.ancho)&&eq(o.h,v.alto)&&eq(o.t,v.centro)&&eq(o.off,v.antepecho)&&pt(o.a,along(w,v.centro)),'Geometría o desplazamiento erróneo')
 const group=buildBRepCurvedWall3D(d,w,'#fff',{style:'Sombreado',phase:'Nueva construcción'},()=>new MeshBasicMaterial({side:DoubleSide}))
 try{
  group.updateMatrixWorld(true)
  const meta=getElementBRepMeta(d,w)
  req(close(meta.voidVolume,v.ancho*v.alto*w.w,.018),'Volumen sustraído incorrecto')
  function hit(sill,delta){
   const [x,z]=along(w,v.centro+delta)
   const n=new Vector3(-Math.sin(o.rot),0,Math.cos(o.rot))
   return new Raycaster(new Vector3(x,sill,z).addScaledVector(n,-.55),n,0,1.1).intersectObject(group,true).length
  }
  const y=v.antepecho+v.alto/2
  req(!hit(y,0)&&hit(y,v.ancho/2+.18)&&hit(v.antepecho+v.alto+.15,0),'El sólido no demuestra un vacío real con jambas y dintel')
 }finally{group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
}
async function inspect(f,r,s){
 const {dim:v,type,lines,points}=f,d=s.model
 req(r.ok,r.reply||'Error del agente')
 validate(structuredClone(d))
 const stages=r.trace||[],ocr=stages.find(t=>t.name==='read_dimensioned_drawing')?.result?.readings
 req(ocr&&stages.some(t=>t.name==='user_image_attached'),'Sin lectura visual')
 const bad=Object.keys(v).filter(k=>!eq(v[k],ocr[k]))
 req(!bad.length,'Cotas mal leídas · '+bad.join(', '))
 if(type===2){inspectHole(d,s.initial,v);return true}
 const a=stages.findIndex(t=>t.name==='vectorize_plan'&&t.result.view==='p0'),b=stages.findIndex(t=>t.name==='lift_model'&&t.result.view==='three')
 req(a>=0&&b>a&&s.view==='three','No se mostró la planta antes del levantamiento')
 const of=k=>d.items.filter(e=>e.k===k)
 req(of('dim').some(e=>eq(len(e),v.ancho))&&of('dim').some(e=>eq(len(e),v.fondo)),'Cotas exteriores no recreadas en el plano')
 function checkLines(els){
  req(els.length===lines.length,'Cantidad de trazos distinta del plano')
  const unused=els.slice()
  for(const l of lines){
   const j=unused.findIndex(e=>edge(e,l))
   req(j>=0,'Extremo de eje fuera de tolerancia')
   unused.splice(j,1)
  }
 }
 if(type===3){
  checkLines(of('beam'))
  for(const k of ['column','footing'])req(of(k).length===points.length&&points.every(p=>of(k).some(e=>pt(e.a,p))),'Falta un apoyo o una zapata')
  req(of('column').every(e=>eq(e.h,v.altura)&&eq(e.w,v.lado))&&of('beam').every(e=>eq(e.off+e.h,v.altura))&&of('footing').every(e=>eq(e.off+e.h,0)),'Desajuste vertical')
 }else if(type===4){
  const pp=of('pipe'),g=connections(d)
  checkLines(pp)
  req(g.nets.length===1&&g.unconnected.length===2&&of('fitting').length===pp.length-1,'Conectividad o número de codos incorrecto')
  req(pp.every(e=>eq(e.w,v.diametro)&&eq(e.h,v.diametro)&&eq(e.slopePct,v.pendiente)&&e.system==='Saneamiento'),'Diámetro, pendiente o sistema incorrecto')
  const expected=lines.reduce((s,[a,b])=>s+Math.hypot(a[0]-b[0],a[1]-b[1]),0)*v.pendiente/100
  req(close(pp[0].off-pp.at(-1).off+pipeDrop(pp.at(-1)),expected,.002),'Desnivel acumulado erróneo')
 }else{
  const walls=of('wall'),levels=v.plantas||1
  req(walls.length===lines.length*levels&&d.levels.length===levels+1,'Número de niveles o de muros incorrecto')
  for(let i=0;i<levels;i++){
   checkLines(walls.filter(e=>e.l===i));req(eq(d.levels[i+1].y,(i+1)*v.altura),'Cota de nivel incorrecta')
  }
  req(walls.every(e=>eq(e.h,v.altura)&&eq(e.w,v.espesor)&&e.topLevel===e.l+1),'Sección o vínculo vertical incorrecto')
  const file=ext=>s.files.find(f=>f.name.endsWith(ext))?.data
  if(type===1){
   const pdf=await PDFDocument.load(file('.pdf')),pages=pdf.getPages(),sheets=sheetKeys(d).map(k=>d.views[k].layout)
   req(pages.length===4&&pages.every(p=>close(p.getWidth()*25.4/72,841)&&close(p.getHeight()*25.4/72,594)),'Faltan hojas A1')
   req(sheets.length===4&&new Set(sheets.map(s=>s.number)).size===4,'Numeración de planos duplicada')
   const vs=sheets.flatMap(s=>s.ports.map(p=>d.views[p.view]))
   const slices=vs.filter(t=>t?.cutA&&t.cutB)
   req(slices.length===2&&slices.some(e=>eq(e.cutA[0],e.cutB[0]))&&slices.some(e=>eq(e.cutA[1],e.cutB[1])),'No hay dos cortes ortogonales')
   req(vs.some(t=>t.detailOf?.length===2&&t.detailOf.every(id=>walls.some(e=>e.id===id))),'Falta detalle vinculado a esquina')
   for(const e of vs){
    const sc=e.cutA?v.escalaSeccion:e.detailOf?v.escalaDetalle:v.escalaPlanta
    const [x,y,w,h]=e.drawingBounds
    req(e.scale==='1 : '+sc&&x>12&&x+w<829&&y>47&&y+h<582,'Escala o márgenes incorrectos')
    if(!e.detailOf)req(close(w*sc/1000,e.cutA&&e.cutA[0]===e.cutB[0]?v.fondo:v.ancho),'Longitud impresa inconsistente')
   }
  }
  if(type===5)req(of('floor').length===1&&eq(of('floor')[0].off+of('floor')[0].h,0)&&pt(of('floor')[0].b,[v.ancho,v.fondo])&&walls.every(e=>e.mat==='Hormigón'),'Losa o material de los vasos incorrectos')
  if(type===6){
   const data=new TextDecoder('windows-1252').decode(file('.bc3')),rows=inventory(d)
   const ref=lines.reduce((s,[a,b])=>s+Math.hypot(a[0]-b[0],a[1]-b[1])*v.altura,0)
   req(data.includes('~M|')&&walls.every(e=>data.includes('#'+e.id+'\\'))&&rows.every(g=>g.price>0)&&close(rows.reduce((s,g)=>s+g.qty,0),ref,.15),'BC3 sin descomposición o mediciones incorrectas')
  }
  if(type===7){
   const book=unzipSync(file('.xlsx')),xml=strFromU8(book['xl/worksheets/sheet2.xml'])
   req(d.parameters.some(p=>p.shared)&&d.parameters.some(p=>!p.shared)&&d.parameters.every(p=>p.guid&&xml.includes(p.guid))&&walls.every(w=>xml.includes('>'+w.id+'<')&&Object.keys(w.values).length>=4),'Excel incompleto o sin identidad de parámetros')
  }
 }
 return true
}
export function officeCases(){
 return Array.from({length:100},(_,j)=>{
  const t=j%10,i=Math.floor(j/10),f=fixture(t,i),[cat,prompt]=tasks[t]
  return {cat,prompt,expect:'Cotejo independiente de dibujo y modelo',ref:f,prepare(ctx){
   const d=blank('Prueba de visión')
   if(t===2){
    const wall=add(d,make('wall',0,{a:[0,0],b:[8,0],curve:{type:'arc',bulge:(i%2?-1:1)*(.18+.022*i),segs:48},h:3,w:.24}))
    validate(d);ctx.resetDoc(d,'three',undefined,true);ctx.choose([wall.id],false)
   }else{validate(d);ctx.resetDoc(d,'p0',undefined,true)}
   return render(f)
  },check:(r,s)=>inspect(f,r,s)}
 })
}

