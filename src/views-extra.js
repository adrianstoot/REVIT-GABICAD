// Additional Views: Callouts, Drafting Views, Legends, Scope Boxes, Replicate, Perspective Camera, Walkthrough & Render Studio / Gallery.
import {add,make,bounds} from './model.js'
import {esc,num} from './plan.js'

let walkTimer=null

export function viewsExtraCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,begin,status,switchView,refresh,viewInfo,viewBase,canvas,saveBlob}){
 if(k==='callout'){
  begin('callout')
  status('Llamada: marque las dos esquinas de la región de detalle en planta.')
  return true
 }
 if(k==='drafting'){
  const count=Object.values(d.views).filter(v=>v.drafting).length+1
  return dialog('Nueva vista de diseño (Drafting View)',
   input('Nombre','name','Detalle constructivo '+count)+
   input('Escala','scale','1 : 10',['1 : 5','1 : 10','1 : 20','1 : 25','1 : 50']),
   v=>{
    const name=v.name.trim()
    if(!name)throw Error('Indique el nombre de la vista de diseño.')
    const key='v'+(d.seq+1)
    transact(()=>{
     d.seq++
     d.views[key]={base:'p0',name,drafting:true,scale:v.scale}
    })
    switchView(key);S.scale=v.scale;refresh()
   },'Crear vista',450)
 }
 if(k==='legends'){
  const count=Object.values(d.views).filter(v=>v.legend).length+1
  return dialog('Nueva vista de leyenda',
   input('Nombre de la leyenda','name','Leyenda de carpinterías '+count)+
   input('Escala','scale','1 : 50',['1 : 20','1 : 50','1 : 100'])+
   check('Generar componentes de leyenda automáticamente','auto',true),
   v=>{
    const name=v.name.trim()
    if(!name)throw Error('Indique un nombre para la leyenda.')
    const key='v'+(d.seq+1)
    transact(()=>{
     d.seq++
     d.views[key]={base:'p0',name,legend:true,scale:v.scale}
     if(v.auto){
      add(d,make('legend',0,{a:[-4,-2],w:4,h:.01,label:name,legendEntries:[
       {name:'Muro básico exterior',color:'#c3c2bb'},
       {name:'Puerta abatible madera',color:'#b48150'},
       {name:'Ventana vidrio doble',color:'#77b3ce'},
       {name:'Estructura hormigón',color:'#8d98a1'}
      ]}))
     }
    })
    switchView(key);S.scale=v.scale;refresh()
    toast('Leyenda creada (reutilizable en múltiples planos).')
   },'Crear leyenda',470)
 }
 if(k==='scope'){
  begin('scope',{type:'Caja de referencia',h:7,off:-.5,label:'Caja '+(d.items.filter(e=>e.k==='scope').length+1)})
  status('Caja de referencia: indique dos esquinas opuestas para delimitar el volumen de recorte 3D.')
  return true
 }
 if(k==='replicate'){
  const key='v'+(d.seq+1)
  transact(()=>{
   d.seq++
   d.views[key]={...structuredClone(d.views[S.view]||{}),base:viewBase(),name:viewInfo().name+' · Réplica'}
  })
  S.open.push(key);S.tile=true
  refresh()
  toast('Vista replicada en mosaico.')
  return true
 }
 if(k==='camera'){
  S.perspective=!S.perspective
  switchView('three')
  if(S.perspective){S.cam.tilt=.12;S.cam.zoom=1.35}
  refresh()
  toast(S.perspective?'Cámara 3D en perspectiva activada (Revit Camera).':'Proyección ortogonal restaurada.')
  return true
 }
 if(k==='walkthrough'){
  if(walkTimer){clearInterval(walkTimer);walkTimer=null;toast('Recorrido detenido.');return true}
  return dialog('Recorrido virtual 3D (Walkthrough)',
   '<div class="band">Animación de cámara alrededor y a través del proyecto</div>'+
   input('Velocidad (pasos/seg)','fps',30)+
   input('Duración (segundos)','sec',6)+
   check('Activar proyección perspectiva','persp',true)+
   check('Activar fondo degradado de cielo','sky',true),
   v=>{
    switchView('three')
    if(v.persp)S.perspective=true
    if(v.sky)S.bgMode='Cielo'
    const steps=Math.max(30,Math.min(360,Math.round((Number(v.sec)||6)*25)))
    let i=0
    const startYaw=S.cam.yaw
    refresh()
    walkTimer=setInterval(()=>{
     i++
     S.cam.yaw=startYaw+i/steps*Math.PI*2
     S.cam.tilt=.28+.15*Math.sin(i/steps*Math.PI*2)
     refresh()
     if(i>=steps){clearInterval(walkTimer);walkTimer=null;toast('Recorrido 3D completado.')}
    },45)
   },'Reproducir recorrido',480)
 }
 if(k==='render'){
  const curStyle=S.style
  return dialog('Renderizar en GABI (Estudio fotorrealista)',
   '<div class="band">Calidad, iluminación y fondo</div>'+
   input('Calidad de salida','quality','Alta (2× DPI)',['Borrador','Media','Alta (2× DPI)','Presentación'])+
   input('Esquema de iluminación','light','Exterior: Solo sol',['Exterior: Solo sol','Exterior: Sol y cielo','Interior: Sol y artificial','Estudio nocturno'])+
   input('Fondo','bg',S.bgMode&&S.bgMode!=='Blanco'?S.bgMode:'Cielo',['Cielo','Degradado','Color sólido','Blanco'])+
   input('Exposición (EV)','ev','0,0')+
   check('Sombras ambientales / Oclusión ambiental (Revit 2027.2)','ao',S.ambientShadows!==false)+
   check('Guardar resultado en la Galería de renderización','saveGal',true),
   v=>{
    const prev={style:S.style,bgMode:S.bgMode,shadows:S.shadows,ambientShadows:S.ambientShadows}
    switchView('three')
    S.style='Realista';S.shadows=true;S.bgMode=v.bg;S.ambientShadows=!!v.ao
    refresh()
    requestAnimationFrame(()=>{
     const url=canvas.toDataURL('image/jpeg',.9)
     if(curStyle!=='Realista')Object.assign(S,prev)
     const entry={id:Date.now(),name:`Render · ${d.name} · ${new Date().toLocaleTimeString('es-ES')}`,quality:v.quality,bg:v.bg,url}
     if(v.saveGal){
      transact(()=>{d.renders??=[];d.renders.unshift(entry);if(d.renders.length>12)d.renders.pop()})
     }
     dialog('Renderización completada',
      `<div style="text-align:center"><img src="${url}" style="max-width:100%;max-height:54vh;border:1px solid var(--border)"></div>
      <p class="muted">${esc(entry.name)} · ${esc(v.quality)} · ${esc(v.light)}</p>`,
      ()=>saveBlob(dataUrlToBlob(url),entry.name+'.png','image/png'),'Descargar PNG',840)
    })
   },'Renderizar',520)
 }
 if(k==='renderGallery'){
  const list=d.renders||[]
  return dialog('Galería de renderización',
   `<div class="band">Renders guardados en el proyecto (${list.length})</div>
   <div class="list" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px">
   ${list.map((r,i)=>`<div style="border:1px solid var(--border);padding:5px;background:var(--field)"><img src="${r.url}" style="width:100%;height:140px;object-fit:cover"><div style="margin-top:4px;font-weight:600">${esc(r.name)}</div><button type="button" class="standard" data-dlrender="${i}">Descargar PNG</button></div>`).join('')||'<p style="grid-column:span 2;padding:12px">No hay renderizaciones guardadas aún. Ejecuta Vista → Renderizar (RR).</p>'}
   </div>`,
   null,'',760)
 }
 return false
}

function dataUrlToBlob(url){
 const [head,b64]=url.split(','),bin=atob(b64),arr=new Uint8Array(bin.length)
 for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i)
 return new Blob([arr],{type:head.match(/:(.*?);/)?.[1]||'image/png'})
}
