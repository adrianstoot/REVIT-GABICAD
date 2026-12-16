import {len,make,slabPieces,height} from './model.js'
import {esc,num,areaOf} from './plan.js'
export const layered=k=>['wall','roof','floor','ceiling'].includes(k)
const functions=['Estructura','Soporte','Capa térmica o de aire','Acabado 1','Acabado 2','Membrana']
export function sizeOf(layers){
 if(!Array.isArray(layers)||!layers.length||layers.length>60||layers.some(l=>!functions.includes(l.fn)||typeof l.mat!=='string'||!Number.isFinite(l.t)||l.t<0||l.t>10||l.fn!=='Membrana'&&l.t<.0001||l.fn==='Membrana'&&l.t!==0))throw Error('Verifique materiales y espesores. Solo una membrana admite espesor cero.')
 const n=layers.reduce((v,l)=>v+l.t,0)
 if(n<.001||n>25)throw Error('El espesor total debe estar entre 1 y 25 000 mm.')
 return n
}
export function netArea(d,e){
 if(e.occt){
  if(e.occt.surface!=null)return e.occt.surface
  if(e.k==='wall')return e.occt.volume/e.w
  const {positions:p,indices:i}=e.occt
  let surface=0
  for(let n=0;n<i.length;n+=3){
   const a=i[n]*3,b=i[n+1]*3,c=i[n+2]*3
   const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
   const normalY=z*u-x*w
   if(normalY>1e-10)surface+=Math.hypot(y*w-z*v,normalY,x*v-y*u)*.5
  }
  return surface
 }
 if(e.k==='wall')return len(e)*e.h-d.items.filter(i=>i.host===e.id).reduce((a,i)=>a+i.w*i.h,0)
 if(!e.b)return 0
 if(e.poly?.length>=3){
  const Y=height(d,e)
  const holes=d.items.filter(j=>['shaft','byface','dormer'].includes(j.k)&&height(d,j)+j.h>Y+.0001&&height(d,j)<Y+e.h-.0001).reduce((s,j)=>s+areaOf(j),0)
  return Math.max(0,areaOf(e)-holes)
 }
 return slabPieces(d,e).reduce((a,[x,y,u,v])=>a+(u-x)*(v-y),0)
}
export function applyLayers(e,list){
 const size=sizeOf(list)
 if(e.k==='wall')e.w=size
 else {if(e.k==='floor')e.off+=e.h-size;e.h=size}
 e.layers=structuredClone(list)
 e.mat=list.find(l=>l.t>0).mat
}
export function editAssembly(doc,element,{dialog,modal,transact,draft,redraw}){
 const wall=element.k==='wall',mm=v=>+((v*1000).toFixed(4))
 const list=structuredClone(element.layers||[{fn:'Estructura',mat:element.mat,t:wall?element.w:element.h}])
 const targets=doc.items.filter(o=>o.k===element.k&&o.type===element.type)
 const name=element.type
 const presets=wall?[{fn:'Acabado 1',prio:4,core:false,mat:'Ladrillo',t:.09},{fn:'Capa térmica o de aire',prio:3,core:false,mat:'Aislamiento',t:.08},{fn:'Estructura',prio:1,core:true,mat:'Hormigón',t:.18},{fn:'Acabado 2',prio:5,core:false,mat:'Enlucido blanco',t:.015}]:[{fn:'Acabado 1',prio:4,core:false,mat:'Roble',t:.015},{fn:'Soporte',prio:2,core:false,mat:'Mortero',t:.045},{fn:'Estructura',prio:1,core:true,mat:'Hormigón',t:.22}]
 const opt=(items,v)=>items.map(n=>`<option value="${esc(n)}" ${v===n?'selected':''}>${esc(n)}</option>`).join('')
 dialog('Editar montaje',`<div class="assemblyTitle"><b>${wall?'Muro básico':element.type==='Cubierta plana'?'Cubierta':'Estructura horizontal'}</b><span id="totalLayer"></span></div><label><span>Tipo</span><input name="name" value="${esc(name)}"></label><label><input type="checkbox" name="duplicate">Duplicar para este ejemplar</label><div class="assemblyForm"><div class="assemblyGraphic"><span>${wall?'Exterior':'Superior'}</span><svg id="assemblyPreview" viewBox="0 0 170 260"></svg><span>${wall?'Interior':'Inferior'}</span></div><div><div class="band">Capas (Prioridad 1–5 personalizable · Revit 2026/2027 · Contorno de núcleo)</div><div class="list"><table class="layerRows"><thead><tr><th>N.º</th><th>Función</th><th>Prior.</th><th>Núcleo</th><th>Material</th><th>Espesor (mm)</th><th>Env.</th></tr></thead><tbody></tbody></table></div><div class="layerButtons">${[['add','Insertar'],['delete','Suprimir'],['up','Subir'],['down','Bajar'],['sample','Ejemplo multicapa']].map(([key,title])=>`<button type="button" class="standard" data-layer="${key}">${title}</button>`).join('')}</div><p>${targets.length===1?'Se modificará un ejemplar.':'Ejemplares de este tipo en el proyecto · '+targets.length} ${element.k==='floor'?'Se conserva la cota superior del suelo.':''}</p></div></div>`,v=>{
 const newName=v.name.trim()
 if(!newName||v.duplicate&&newName===name||newName!==name&&doc.items.some(e=>e.k===element.k&&e.type===newName))throw Error('Asigne un nombre de tipo único.')
 sizeOf(list)
 const current=v.duplicate?[]:targets
 const success=transact(()=>{
 for(const item of current){
 if(item.pin)throw Error('El tipo incluye un elemento fijado.')
 applyLayers(item,list);item.type=newName
 }
 if(!draft&&v.duplicate){applyLayers(element,list);element.type=newName}
 const base=make(element.k,element.l)
 applyLayers(base,list)
 doc.types[element.k]={type:newName,layers:base.layers,mat:base.mat,...(wall?{w:base.w}:{h:base.h,off:base.off})}
 })
 if(success&&draft){applyLayers(draft,list);draft.type=newName;redraw()}
 return success
 },'Aceptar',896)
 let index=0
 const rows=modal.querySelector('.layerRows tbody')
 const lambdaOf=mat=>doc.materialMeta?.[mat]?.lambda??({'Aislamiento':.035,'Hormigón':1.65,'Ladrillo':.68,'Roble':.16,'Cedro':.12,'Enlucido blanco':.4,'Mortero':1.1,'Piedra':1.4,'Vidrio':.96,'Acero':50})[mat]??.8
 const preview=()=>{
 const total=list.reduce((n,l)=>n+l.t,0)
 const rVal=0.17+list.reduce((s,l)=>s+(l.t>0?l.t/lambdaOf(l.mat):0),0)
 modal.querySelector('#totalLayer').textContent=`Grosor total　${num(total*1000,1)} mm　·　R = ${num(rVal,2)} m²K/W　·　U = ${num(1/rVal,2)} W/m²K`
 let y=5
 modal.querySelector('#assemblyPreview').innerHTML=list.map((l,i)=>{
 const dy=Math.max(.2,250*l.t/(total||1))
 const svg=`<rect x="7" width="156" y="${y}" height="${dy}" fill="${esc(doc.colors[l.mat])}" stroke="#444" stroke-width=".75"/><rect x="8" width="154" y="${y+1}" height="${Math.max(dy-2,0)}" fill="${i===index?'#1894ff33':'transparent'}" stroke="${i===index?'#127dd4':'none'}"/>`+(dy>19?`<text x="85" y="${y+dy/2+4}" font-size="11" text-anchor="middle" fill="#222" stroke="#fff" stroke-width="2.5" paint-order="stroke">${esc(l.mat)}</text>`:'')
 y+=dy;return svg
 }).join('')
 ;[...rows.rows].forEach((r,i)=>r.classList.toggle('focused',i===index))
 for(const btn of modal.querySelectorAll('[data-layer]')){
 const k=btn.dataset.layer
 btn.disabled=k==='up'&&index===0||k==='down'&&index===list.length-1||k==='delete'&&list.length===1
 }
 }
 function render(){
 const defPrio=fn=>fn==='Estructura'?1:fn==='Soporte'?2:fn.includes('térmica')?3:fn==='Acabado 1'?4:5
 rows.innerHTML=list.map((l,i)=>{
  const isCore=l.core!=null?!!l.core:l.fn==='Estructura'
  return `<tr${isCore?' style="background:#e8f2fc55"':''}><td>${i+1}</td><td><select aria-label="Función">${opt(functions,l.fn)}</select></td><td><input type="number" min="1" max="5" value="${l.prio??defPrio(l.fn)}" aria-label="Prioridad" style="width:40px"></td><td style="text-align:center"><input type="checkbox" aria-label="Núcleo" ${isCore?'checked':''} style="width:16px"></td><td><select aria-label="Material">${opt(Object.keys(doc.colors),l.mat)}</select></td><td><input type="number" step=".1" min="0" value="${mm(l.t)}" aria-label="Espesor" ${l.fn==='Membrana'?'disabled':''}></td><td><input type="checkbox" aria-label="Envolvente" ${l.wrap?'checked':''} style="width:16px"></td></tr>`
 }).join('')
 ;[...rows.rows].forEach((row,i)=>{
 const [fn,mat]=row.querySelectorAll('select'),[prio,coreCb,input,wrap]=row.querySelectorAll('input'),l=list[i]
 row.onfocusin=row.onclick=()=>{index=i;preview()}
 fn.onchange=()=>{l.fn=fn.value;l.prio=defPrio(l.fn);l.core=l.fn==='Estructura';if(l.fn==='Membrana')l.t=0;else if(!l.t)l.t=.02;render()}
 prio.oninput=()=>{l.prio=Math.max(1,Math.min(5,+prio.value||1))}
 coreCb.onchange=()=>{l.core=coreCb.checked;render()}
 mat.onchange=()=>{l.mat=mat.value;preview()}
 input.oninput=()=>{l.t=Number(input.value)/1000;preview()}
 wrap.onchange=()=>{l.wrap=wrap.checked}
 })
 preview()
 }
 for(const btn of modal.querySelectorAll('[data-layer]'))btn.onclick=()=>{
 const k=btn.dataset.layer
 if(k==='sample'){list.splice(0,list.length,...structuredClone(presets));index=0}
 else if(k==='add')list.splice(index,0,{fn:'Acabado 1',mat:'Enlucido blanco',t:.015})
 else if(k==='delete'){list.splice(index,1);index=Math.min(index,list.length-1)}
 else{const [current]=list.splice(index,1);index+=k==='up'?-1:1;list.splice(index,0,current)}
 render()
 }
 render()
}
