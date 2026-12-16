import {glyph,label27} from './ribbon27'
import {esc} from './plan'

const sections={
 new:['new','family','mass','titleBlock','annotation'],
 open:['open','load','openGbi','backup','cloudOpen','ifc','ifcOptions','samples','recover'],
 saveas:['saveas','quickDownload','history','saveFamily','template','library'],
 export:['pdf','cad','dwf','ifcOut','fbx','objects','gbxml','nwc','media','reports','config'],
 print:['print','preview','setup'],
}
const more={
 samples:['demo','armadura','alumbrado','planos'],
 library:['saveFamily','saveGroup','saveView'],cad:['dwg','dxf','dgn','sat'],objects:['obj','stl','gltf','usd'],
 media:['walkthrough','solar','png','svg'],reports:['csv','areaReport'],config:['dwgOptions','dgnOptions','ifcOptions']
}
const items={
 history:['Versiones del proyecto','Project History','history'],backup:['Proyectos de este navegador','Browser Projects','history'],quickDownload:['Descargar copia .gbi','Download .gbi Copy','qsave'],
 new:['Proyecto','Project','File'],open:['Proyecto','Project','qopen'],saveas:['Proyecto','Project','qsave'],
 family:['Familia','Family','family'],load:['Familia','Family','load'],mass:['Masa conceptual','Conceptual Mass','mass'],
 titleBlock:['Cuadro de rotulación','Title Block','LayoutTemplate'],annotation:['Símbolo de anotación','Annotation Symbol','symbol'],
 openGbi:['Archivo de GABI','GABI File','FolderOpen','open'],cloudOpen:['Modelo en la nube','Cloud Model','Cloud'],
 ifc:['Vincular IFC','Link IFC','ifc'],ifcOptions:['Opciones de IFC','IFC Options','Settings'],
 samples:['Archivos de ejemplo','Sample Files','house'],demo:['Casa del Lago','Lake House','house'],armadura:['Muro armado','Reinforced wall','rebar'],planos:['Planos y alzados','Sheets and Elevations','sheet'],alumbrado:['Alumbrado','Lighting','light'],recover:['Recuperar última edición','Recover Last Edit','history'],
 recent:['Último guardado','Last saved project','qopen'],saveFamily:['Familia','Family','family'],
 template:['Plantilla','Template','File'],library:['Biblioteca','Library','Library'],saveGroup:['Grupo','Group','group'],saveView:['Vista','View','three'],
 pdf:['PDF','PDF','qpdf'],cad:['Formatos CAD','CAD Formats','import'],dwg:['DWG','DWG','File'],dxf:['DXF','DXF','File'],
 dgn:['DGN','DGN','File'],sat:['ACIS (SAT)','ACIS (SAT)','File'],dwf:['DWF/DWFx','DWF/DWFx','dwf'],ifcOut:['IFC','IFC','ifc'],
 fbx:['FBX (via glTF/GLB)','FBX (via glTF/GLB)','Box'],objects:['OBJ / STL / glTF / USDZ','OBJ / STL / glTF / USDZ','Boxes'],obj:['OBJ','OBJ','Box'],stl:['STL','STL','Box'],gltf:['glTF / GLB (3D Web)','glTF / GLB (3D Web)','Box'],usd:['USDZ (Apple/OpenUSD)','USDZ (Apple/OpenUSD)','Box'],
 gbxml:['gbXML','gbXML','gbxml'],nwc:['NWC','NWC','Box'],media:['Imágenes y animaciones','Images and Animations','Image'],
 walkthrough:['Recorrido','Walkthrough','Video'],solar:['Estudio solar','Solar Study','Sun'],png:['Vista 3D (PNG)','3D View (PNG)','Image'],svg:['Planta vectorial (SVG)','Floor Plan (SVG)','plan'],
 reports:['Informes','Reports','FileText'],csv:['Tabla de planificación (CSV)','Schedule (CSV)','schedule'],areaReport:['Informe de habitación/área','Room/Area Report','area'],
 config:['Opciones','Options','Settings'],dwgOptions:['Configuración de exportación DWG/DXF','DWG/DXF Export Setup','Settings'],dgnOptions:['Configuración de exportación DGN','DGN Export Setup','Settings'],
 print:['Imprimir','Print','qprint'],preview:['Vista preliminar','Print Preview','FileSearch'],setup:['Configurar impresión','Print Setup','Settings'],
 closeDoc:['Cerrar','Close','FolderClosed'],close:['Salir de GABI','Exit GABI','LogOut'],theme:['Opciones','Options','Settings']
}
const working=new Set('armadura alumbrado planos backup history quickDownload new family mass titleBlock annotation open load openGbi cloudOpen ifc ifcOptions demo recover recent saveas saveFamily template saveGroup saveView pdf dwg dxf dgn sat dwf ifcOut fbx obj stl gltf usd gbxml nwc walkthrough solar png svg csv areaReport dwgOptions dgnOptions print preview setup theme close closeDoc save export'.split(' '))
const keys={new:'Ctrl+N',open:'Ctrl+O',saveas:'Ctrl+Mayús+S',print:'Ctrl+P'}
export function backstage27(popup,en,enabled){
 const title=k=>items[k]?.[+en]||label27(k,en)
 const top=['new','open','save','saveas','export','print','closeDoc']
 function item(k,small=false,caption){
  const cmd=items[k]?.[3]||k,folder=small&&more[k],hasMenu=folder||(!small&&sections[k])
  const disabled=!folder&&(!working.has(cmd)||(cmd==='saveFamily'&&!enabled(cmd)))
  const name=caption||(small||k==='closeDoc'?title(k):label27(k,en))
  const id=folder?'data-folder="'+k+'"':'data-c="'+cmd+'"'
  const img=small||k==='closeDoc'?items[k]?.[2]||k:k
  return `<button ${id} ${disabled?'disabled':''} ${hasMenu?'aria-haspopup="menu"':''}>${glyph(img,small?24:32)}<span>${esc(name)}</span>${hasMenu?'<i class="next"></i>':small&&keys[k]?'<small class="push">'+keys[k]+'</small>':''}</button>`
 }
 popup.className=''
 popup.innerHTML=`<div id="backstage"><div class="fileItems">${top.map(k=>item(k)).join('')}</div><div id="recentFiles"></div><div class="fileBottom">${item('theme',true)}${item('close',true)}</div></div><div id="fileSub" hidden></div>`
 const panel=popup.querySelector('#recentFiles'),submenu=popup.querySelector('#fileSub'),buttons=popup.querySelectorAll('.fileItems button')
 let current
 function section(k){
  if(current===k)return
  current=k
  submenu.hidden=true
  const listing=sections[k]||['recent','recover','backup','demo']
  const label=sections[k]?label27(k,en):en?'Recent Documents':'Documentos recientes'
  panel.innerHTML='<b>'+esc(label)+'</b>'+listing.map(t=>{
   let text
   if(t==='recent'||t==='recover'){
    const raw=localStorage[t==='recent'?'gabiRecent':'gabiRecovery']
    if(!raw)return ''
    try{text=JSON.parse(raw).name+'.gbi'+(t==='recover'?(en?' (Recovery)':' (Recuperación)'):'')}catch{return ''}
   }
   if(t==='demo'&&!sections[k])text='Casa del Lago.gbi'
   return item(t,true,text)
  }).join('')
  panel.scrollTop=0
  buttons.forEach(b=>b.classList.toggle('highlight',k===b.dataset.c))
  for(const entry of panel.querySelectorAll('button')){
   const f=entry.dataset.folder
   const show=()=>{
    submenu.hidden=!f
    if(!f)return
    submenu.innerHTML=more[f].map(t=>item(t,true)).join('')
    const pos=entry.getBoundingClientRect()
    submenu.style.left=Math.min(pos.right-2,innerWidth-submenu.offsetWidth-5)+'px'
    submenu.style.top=Math.min(pos.top,innerHeight-submenu.offsetHeight-5)+'px'
   }
   entry.onpointerenter=entry.onfocus=show
   if(f)entry.onclick=()=>{show();submenu.querySelector('button:enabled')?.focus()}
  }
 }
 section('')
 for(const b of buttons){
  b.onpointerenter=b.onfocus=()=>section(b.dataset.c)
  b.onclick=e=>{
   if(sections[b.dataset.c]&&(e.target.closest('.next')||b.dataset.c==='export')){
    e.stopPropagation();section(b.dataset.c);panel.querySelector('button:enabled')?.focus()
   }
  }
 }
 popup.hidden=false;popup.style.left='0px';popup.style.top=document.getElementById('tabs').getBoundingClientRect().bottom+'px'
}
