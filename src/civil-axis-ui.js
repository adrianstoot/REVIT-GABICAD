import {axisModel,axisPayload,stationList,stationCSV,exampleAxis} from './civil-axis.js'
import {esc} from './plan.js'
import {processBIM} from './delivery.js'
const lines=rows=>rows.map(q=>q.join('   ')).join('\n')
function read(s){
 return s.trim().split(/\r?\n/).map(row=>row.trim().split(/[,;\s]+/).map(Number))
}
function plot(axis,pk){
 const {samples:q,at,length}=axis,p=at(pk)
 const shape=(keyX,keyY,width,title,color,profile=false)=>{
  const xs=q.map(v=>v[keyX]),ys=q.map(v=>v[keyY])
  const x0=Math.min(...xs),y0=Math.min(...ys),dx=Math.max(...xs)-x0,dy=Math.max(...ys)-y0
  const factor=Math.min((width-52)/(dx||1e-12),119/(dy||1e-12))
  const sx=profile?(width-54)/dx:factor,sy=profile?107/Math.max(1,dy):factor
  const px=v=>width/2+(v[keyX]-x0-dx/2)*sx,py=v=>98-(v[keyY]-y0-dy/2)*sy
  const marks=profile?axis.profile:axis.plan
  return `<svg style="width:100%;border:1px solid #b2bfcb;background:white" viewBox="0 0 ${width} 182">
  <g stroke="#e4ebf0" stroke-width=".7">${Array.from({length:6},(_,i)=>`<path d="M12 ${35+24*i}h${width-24}"/>`).join('')}${Array.from({length:9},(_,i)=>`<path d="M${20+(width-40)*i/8} 28v138"/>`).join('')}</g>
  <text x="12" y="18" font-size="12" fill="#263e56" font-weight="600">${title}</text>
  <polyline stroke="${color}" fill="none" stroke-width="2.1" points="${q.map(v=>px(v).toFixed(2)+','+py(v).toFixed(2)).join(' ')}"/>
  ${[...marks,{s:length}].map(m=>{const v=at(m.s);return `<circle cx="${px(v)}" cy="${py(v)}" r="3" stroke="${color}" stroke-width="1.5" fill="#fff"/>`}).join('')}
  <path d="M${px(p)} 26V167" stroke="#b6551e" stroke-dasharray="3 3"/><circle cx="${px(p)}" cy="${py(p)}" r="4.3" fill="#bd5716" stroke="white" stroke-width="1.4"/>
  <text x="12" y="175" font-size="10.5" fill="#43596c">${profile?'Cota '+y0.toFixed(3)+' a '+(y0+dy).toFixed(3)+' m   ·   Escala vertical ampliada':'E / N locales    ·    '+length.toFixed(3)+' m'}</text></svg>`
 }
 return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${shape('x','y',355,'Planta · Norte arriba','#087599')}${shape('pk','z',355,'Perfil longitudinal','#2c7254',true)}</div>
 <div style="background:#edf4fa;padding:7px 10px;color:#113e68;border:1px solid #adc6db"><b>PK ${p.station}</b>　 E ${p.x.toFixed(3)}　 N ${p.y.toFixed(3)}　 Z ${p.z.toFixed(3)} m　 ${p.slope.toFixed(3)} %　 ${p.radius?'R '+p.radius.toFixed(2)+' m':'Recta'}</div>`
}
export function axisDialog(ctx,exportAll){
 const {d,modal,dialog,input,saveBlob,transact}=ctx
 const old=d.axes?.[0],entry=old?.horizontal?old:exampleAxis
 const label=old?.name||entry.name
 const pts=old?.points?old.points.map(([x,y],i)=>[x,y,old.radii?.[i-1]||0]):[[0,0,0],[40,0,12],[80,35,0]]
 const grid='display:grid;grid-template-columns:1fr 1fr;gap:6px;min-width:0'
 const data=(title,k,rows)=>`<div><div class="band">${title}</div><textarea spellcheck="false" style="resize:vertical;width:100%;padding:5px;font:12px/1.35 Consolas" name="${k}" rows="5">${esc(lines(rows))}</textarea></div>`
 const btn=(id,t)=>`<button type="button" class="standard" id="${id}">${t}</button>`
 dialog('Alineación civil · IFC 4.3',`<div style="${grid}">${input('Nombre del eje','name',label)}${input('PK inicial (m)','station',old?.station??entry.station)}</div>
 ${input('Definición','mode',old&&!old.horizontal?'Vértices':'Tramos 3D',['Tramos 3D','Vértices'])}
 <div id="civilSegments">
 <div style="${grid}">${input('Este, Norte, Z (m)','origin',entry.origin.join(', '))}${input('Ángulo desde el Este (°)','heading',entry.heading)}</div>
 <div style="${grid}">${data('Planta · Longitud, radio inicial y final (m)','horizontal',entry.horizontal)}${data('Perfil · Longitud (m), pendiente inicial y final (%)','vertical',entry.vertical)}</div>
 <div style="margin:3px 0 7px">Radio 0 para rectas. Positivo a la izquierda, negativo a la derecha. Los cambios de curvatura generan clotoides.</div>
 <div id="axisPreview"></div><input id="axisPK" aria-label="Consultar PK" type="range" min="0" max="1000" value="500" style="width:100%">
 <div style="${grid}">${input('Intervalo de PK (m)','step',10)}<div>${btn('axisCSV','Descargar replanteo CSV')}</div></div></div>
 <div id="civilPI">${data('Este, Norte y radio en vértice (m)','pts',pts)}</div>
 <p class="workState" role="status"></p>${btn('getAxis','Exportar IFC con eje')}`,()=>{
  const entry=parse()
  if(entry.horizontal)axisModel(entry)
  transact(()=>{d.axes=[entry,...(d.axes||[]).slice(1)]},'Editar eje civil')
 },'Guardar eje',778)
 const el=q=>modal.querySelector(q),val=k=>el('[name="'+k+'"]').value.trim()
 const message=t=>el('.workState').textContent=t
 function parse(){
  const name=val('name'),station=Number(val('station'))
  if(!name||!Number.isFinite(station)||!val('station'))throw Error('Indica el nombre y el PK de inicio.')
  if(val('mode')==='Tramos 3D')return {name,station,heading:Number(val('heading')),origin:read(val('origin'))[0],horizontal:read(val('horizontal')),vertical:read(val('vertical'))}
  const pts=read(val('pts'))
  if(pts.length<2||pts.some(a=>a.length<2||a.length>3||!a.every(Number.isFinite)||a[2]<0))throw Error('Coordenadas o radio no válidos.')
  return {name,station,points:pts.map(p=>p.slice(0,2)),radii:pts.slice(1,-1).map(p=>p[2]||0)}
 }
 function render(){
  const modern=val('mode')==='Tramos 3D'
  el('#civilSegments').hidden=!modern;el('#civilPI').hidden=modern
  message('')
  try{
   if(modern){
    const model=axisModel(parse())
    el('#axisPreview').innerHTML=plot(model,model.length*Number(el('#axisPK').value)/1000)
   }
  }catch(error){el('#axisPreview').textContent='';message(error.message)}
 }
 for(const field of modal.querySelectorAll('input,textarea,select'))field.addEventListener('input',render)
 el('#axisCSV').onclick=()=>{try{saveBlob('\uFEFF'+stationCSV(stationList(parse(),Number(val('step')))),d.name+'-PK.csv','text/csv')}catch(error){message(error.message)}}
 el('#getAxis').onclick=async ev=>{
  const button=ev.currentTarget
  try{
   const line=axisPayload(parse())
   button.disabled=true;message('Generando trazado IFC…')
   const r=await processBIM({op:'alignment',ifc:exportAll(),lines:[line,...(d.axes||[]).slice(1).map(axisPayload)]})
   saveBlob(r.ifc,d.name+'-Eje.ifc','application/x-step');message('IFC 4.3 · '+r.axes+' ejes.')
  }catch(error){message(error.message)}finally{button.disabled=false}
 }
 render()
}

