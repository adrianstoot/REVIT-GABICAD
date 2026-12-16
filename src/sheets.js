import {projectionQueue} from './projection-queue.js'
import {projectedBase} from './paper-projection.js'
import {dimensions,papers,placeable,port,sheetKeys,sheetOf,newLayout,titleOf,isTable} from './sheet-data'
import {esc,plan} from './plan'
import {bounds} from './model'
import {paperTable,issuedPlan,marksSVG} from './paper-marks.js'
import {applyTemplate} from './view-settings'
import {viewport} from './scene'

const clip=(s,n)=>String(s??'').length>n?String(s).slice(0,n-1)+'…':String(s??'')
const tr=(x,y)=>`translate(${x} ${y})`
const text=(x,y,s,size=2.7,bold=false,anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" font-weight="${bold?600:400}">${esc(s)}</text>`
const rule=(d,w=.2)=>`<path d="${d}" stroke="#1b2228" stroke-width="${w}" fill="none"/>`
const rect=(x,y,w,h,style='fill="none" stroke="#1b2228" stroke-width=".28"')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${style}/>`
const num=v=>Math.round(v*10)/10
function titleBlock(d,l,w,h,scales){
 if(!l.block)return ''
 const projRevs=(d.extraSettings?.revisions?.items||[]).map(r=>({num:r.num,date:r.date,text:r.desc}))
 const revs=(l.revisions.length?l.revisions:projRevs).slice(-4),rheight=revs.length*5
 return rect(12,6,w-18,h-12)+`<g transform="${tr(w-178,h-36)}">
 ${rect(0,-rheight,172,30+rheight,'stroke="#1b2228" fill="white" stroke-width=".45"')}
 ${revs.map((r,i)=>`<g transform="translate(0 ${(i-revs.length)*5})">${rule('M0 0H172M13 0V5M146 0V5')+text(2,3.5,clip(r.num,6),2.4,true)+text(15,3.5,clip(r.text,78),2.45)+text(148,3.5,clip(r.date,13),2.4)}</g>`).join('')}
 ${rule('M0 0H172M0 15H172M33 0V30M136 0V30M87 15V30M111 15V30')}
 ${text(3,10.3,'GABI',7,true)+text(36,5,'PROYECTO',2.2)+text(36,11.3,clip(d.name,37),4.4,true)+text(139,5,'N.º DE PROYECTO',2.2)+text(139,11,clip(d.info.numero,14),3.7,true)}
 ${text(3,20,'DIBUJADO POR',2.2)+text(3,26,clip(l.author||d.info.autor,15),3.2,true)+text(36,20,'TÍTULO DEL PLANO',2.2)+text(36,26,clip(l.title,25),3.3,true)}
 ${text(89,20,'FECHA',2.2)+text(89,26,clip(l.date,12),2.7)+text(113,20,'ESCALA',2.2)+text(113,26,scales.size===1?[...scales][0]:scales.size?'Varias':'—',3)}
 ${text(139,20,'PLANO  /  '+l.paper,2.2)+text(139,27,clip(l.number,10),4.8,true)}
 </g>`
}
// Render orthographic views into a separate WebGL canvas. The image is rebuilt from the model on each document change.
let plotCanvas,plotWorld
function modelImage(d,state,scale,den){
 if(!plotWorld){
  plotCanvas=document.createElement('canvas')
  plotCanvas.style.cssText='position:fixed;left:-6000px;top:0;visibility:hidden;pointer-events:none'
  document.body.append(plotCanvas)
  plotWorld=viewport(plotCanvas)
 }
 const resize=(w,h)=>{plotCanvas.style.width=w+'px';plotCanvas.style.height=h+'px';plotWorld.resize()}
 resize(120,90);plotWorld.rebuild(d,state);plotWorld.render()
 const base=state.cam.base,w=base.w*1000/den+4,h=base.h*1000/den+4
 const ratio=Math.min(5,1750/Math.max(w,h))
 const W=Math.max(2,Math.round(w*ratio)),H=Math.max(2,Math.round(h*ratio))
 resize(W,H)
 state.cam.zoom=W/w*1000/den/Math.min(W*.895/base.w,H*.87/base.h)
 plotWorld.render()
 return {w,h,scale,svg:`<image x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" href="${plotCanvas.toDataURL('image/png')}"/>`}
}
function diagram(d,view,s,base,project){
 const record=d.views?.[view]
 const scale=record?.issue?record.scale:s.scale,den=Number(scale?.split(':').pop())||100
 try{
  if(isTable(d,view)&&!record?.legend){const g=paperTable(d,view,s);return {...g,svg:marksSVG(g.marks)}}
  if(record?.issue&&/^p\d+$/.test(base)){
   const g=issuedPlan(d,view,den),[x,y,w,h]=g.clip
   const ids=new Set(g.items.map(e=>e.id)),factor=g.fac*4
   const screen=([x,z])=>[(x-g.cx)*factor,(z-g.cz)*factor]
   const scene=plan(d,{...s,...record.issue,printingSet:true,visible:e=>ids.has(e.id),viewRange:null},{scale:factor,screen},g.level)
   const id='crop'+view.replace(/[^\w]/g,'')
   return {w:g.w,h:g.h,scale,svg:`<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath></defs><g clip-path="url(#${id})"><g transform="scale(.25)" font-size="11">${scene}</g></g>${marksSVG(g.marks)}`}
  }
 }catch(err){return {w:145,h:18,scale:'',svg:'<g fill="#9c2525">'+text(-69,0,clip(err.message,83),2.85,true)+'</g>'}}
 if(projectedBase(base))return project(d,view,s)
 if(!/^[pcs]\d+$/.test(base))return modelImage(d,s,scale,den)
 const level=Number(base.slice(1)),{a,b}=bounds({...d,items:d.items.filter(e=>s.visible(e)&&(e.l===level||e.k==='grid'))})
 const cx=(a[0]+b[0])/2,cz=(a[2]+b[2])/2
 const factor=4000/den,screen=([x,z])=>[(x-cx)*factor,(z-cz)*factor]
 return {w:(b[0]-a[0])*1000/den+12,h:(b[2]-a[2])*1000/den+12,scale,
 svg:`<g transform="scale(.25)" font-size="11">${plan(d,s,{scale:factor,screen},level)}</g>`}
}
function viewGraphic(i,p,graphic,name){
 const {w,h,svg,scale}=graphic,x=-w/2,y=h/2+6,lineW=p.titleLen||w
 const caption=`<g data-caption="${i}" transform="${tr(x,y)}">${rule(`M0 0h${lineW}`,.38)}
 <circle cx="4.25" r="4.25" fill="white" stroke="#20252b" stroke-width=".3"/>${text(4.25,1.05,clip(p.num,4),2.7,true,'middle')+text(10,-1.7,clip(p.title||name,Math.max(8,Math.floor(lineW/2.5))),3.5,true)+text(10,4,scale,2.75)}<circle class="nonprint" cx="0" cy="0" r="1.2" fill="#1d6ac7"/><circle class="nonprint" cx="${lineW}" cy="0" r="1.2" fill="#1d6ac7"/></g>`
 return `<g data-port="${i}" transform="${tr(p.x,p.y)} rotate(${p.angle})"><g pointer-events="none">${svg}</g>${rect(x,-h/2,w,h,'class="portEdge" fill="transparent" stroke="none"')}${p.caption?caption:''}</g>`
}
export function sheets(ctx){
 const {doc,S,viewInfo,viewBase,cam,dflt,faces,dialog,modal,transact,input,check,switchView,refresh,props,toast,saveBlob,icon}=ctx
 const special=document.getElementById('special'),browser=document.getElementById('browser')
 const active=()=>viewBase()==='sheet',layout=()=>doc().views[S.view]?.layout
 let selected=-1,drag,placing='',zoom=1,frames=[],pending
 const current=()=>layout()?.ports[selected]
 const cmd=(key,label,glyph)=>`<button data-c="${key}">${icon(glyph,15)} ${label}</button>`
 function reset(){selected=-1;drag=null;placing='';zoom=1;pending=null}
 function state(view){
  const base=viewBase(view),saved=S.views[view],c=cam(...(faces[base]||[]))
  if(saved?.cam&&!faces[base]){c.yaw=saved.cam.yaw;c.tilt=saved.cam.tilt}
  const st={...S,...dflt(),...saved,view,cam:c,hover:0,ids:[],darkCanvas:false}
  if(base==='mep'&&!saved)Object.assign(st,{style:'Rayos X',shadows:false,discipline:'Coordinación',cats:['tree','plant','site','pool']})
  applyTemplate(doc(),st)
  const record=doc().views?.[view]
  if(record?.issue)Object.assign(st,record.issue,{scale:record.scale||st.scale})
  return st
 }
 const project=projectionQueue(view=>{
  if(!active()||!layout()?.ports.some(p=>p.view===view))return
  if(drag){requestAnimationFrame(()=>{if(active())refresh()});return}
  refresh()
 })
 function graphic(p,i){return viewGraphic(i,p,diagram(doc(),p.view,state(p.view),viewBase(p.view),project),viewInfo(p.view).name)}
 function page(){
  const d=doc(),l=layout(),[w,h]=dimensions(l)
  const scales=new Set()
  frames=l.ports.map((p,i)=>{
   const s=state(p.view),g=diagram(d,p.view,s,viewBase(p.view),project)
   if(g.scale)scales.add(g.scale)
   return g
  })
  const grid=l.grid?`<g class="nonprint"><defs><pattern id="gridSheet" patternUnits="userSpaceOnUse" width="${l.grid}" height="${l.grid}">${rule(`M0 0H${l.grid}M0 0V${l.grid}`,.22)}</pattern></defs><rect width="100%" height="100%" fill="url(#gridSheet)" opacity=".42"/></g>`:''
  const drawing=l.ports.map((p,i)=>viewGraphic(i,p,frames[i],viewInfo(p.view).name)).join('')
  return `<div class="paperSpace"><svg xmlns="http://www.w3.org/2000/svg" id="drawingPage" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="Arial, sans-serif" fill="#121619" color="#121619" style="--paper:#fff">${rect(0,0,w,h,'fill="white"')}${grid}${drawing}${titleBlock(d,l,w,h,scales)}</svg></div>`
 }
 function toolbar(){
  return cmd('sheet','Nuevo plano','sheet')+cmd('viewport','Colocar vista','PanelsTopLeft')+cmd('titleBlock','Cuadro de rotulación','LayoutTemplate')+cmd('revisionSheet','Revisiones','FileClock')+cmd('guide','Rejilla guía','Grid3X3')+cmd('saveSheet','SVG','FileDown')+cmd('print','Imprimir','qprint')+cmd('sheetFit','Ajustar','fit')
 }
 function propertyGrid(group,row){
  const l=layout(),p=current(),[w,h]=dimensions(l)
  if(p){
   group('Ventana gráfica',row('Vista',viewInfo(p.view).name)+row('Vista en plano','Intercambiar…','swapView','button')+row('Número de detalle',p.num,'vp_num')+row('Título en plano',p.title,'vp_title')+row('Mostrar título',p.caption,'vp_caption')+row('Giro en plano',p.angle+'°','vp_angle',['0°','90°','-90°']))
   group('Posición',row('Centro X (mm)',p.x,'vp_x')+row('Centro Y (mm)',p.y,'vp_y')+row('Vista de origen','Abrir','sourceView','button')+row('Quitar del plano','Eliminar','removePort','button'))
  }
  group('Datos de identidad',row('Número de plano',l.number,'page_number')+row('Nombre de plano',l.title,'page_title')+row('Dibujado por',l.author,'page_author')+row('Fecha de emisión',l.date,'page_date')+row('Revisión actual',l.revisions.at(-1)?.num||'—')+row('Revisiones','Editar…','revisionSheet','button'))
  group('Composición de plano',row('Formato',l.paper+' · '+w+' × '+h+' mm')+row('Cuadro de rotulación','Editar…','titleBlock','button')+row('Rejilla guía',l.grid?l.grid+' mm':'Ninguna')+row('Vistas',l.ports.length)+row('Colocar vista','Añadir…','viewport','button'))
 }
 function field(key,v){
  if(!active()||!key.match(/^(vp|page)_/))return false
  let [prefix,k]=key.split('_'),target=prefix==='vp'?current():layout()
  if(!target||!Object.hasOwn(target,k))return true
  if(k==='angle')v=parseInt(v)
  if(k==='x'||k==='y')v=num(Number(v.replace(',','.')))
  transact(()=>{target[k]=typeof v==='string'?v.trim():v})
  return true
 }

 function editPage(create=false,copy=false){
  const d=doc(),others=sheetKeys(d).map(k=>d.views[k].layout.number.toUpperCase())
  let n=101
  while(others.includes('A'+n))n++
  const l=create&&!copy?newLayout('A'+n,'Sin nombre'):structuredClone(layout())
  if(copy){l.number='A'+n;l.title+=' - Copia';l.ports=[];l.revisions=[]}
  const sizes=Object.keys(papers).map(k=>k+' · '+papers[k].join(' × ')+' mm')
  dialog(create?'Nuevo plano':'Cuadro de rotulación',
   '<div class="band">Datos de identidad</div>'+input('Número de plano','number',l.number)+input('Nombre de plano','title',l.title)+input('Dibujado por','author',l.author||d.info.autor)+input('Fecha de emisión','date',l.date||new Date().toLocaleDateString('es-ES'))+
   '<div class="band">Cuadro de rotulación</div>'+input('Tamaño de papel','paper',sizes.find(t=>t.startsWith(l.paper)),sizes)+input('Orientación','orientation',l.vertical?'Vertical':'Horizontal',['Horizontal','Vertical'])+check('Mostrar cuadro de rotulación','block',l.block),
   v=>{
    const no=v.number.trim()
    if(!no||!v.title.trim())throw Error('Indica el número y el nombre del plano.')
    if(sheetKeys(d).some(k=>(create||k!==S.view)&&d.views[k].layout.number.toUpperCase()===no.toUpperCase()))throw Error('El número de plano ya existe.')
    const [oldW,oldH]=dimensions(l)
    Object.assign(l,{number:no,title:v.title.trim(),paper:v.paper.split(' ')[0],vertical:v.orientation==='Vertical',block:!!v.block,author:v.author.trim(),date:v.date.trim()})
    const [w,h]=dimensions(l)
    for(const p of l.ports){p.x=num(p.x*w/oldW);p.y=num(p.y*h/oldH)}
    const key=create?'v'+(d.seq+1):S.view
    if(transact(()=>{if(create)d.seq++;d.views[key]={base:'sheet',name:titleOf(l),layout:l}})&&create)switchView(key)
   },'Aceptar',485)
 }
 function revisions(){
  const l=layout(),rows=structuredClone(l.revisions)
  const row=r=>`<tr><td><input aria-label="N.º" value="${esc(r.num)}" required></td><td><input aria-label="Fecha" value="${esc(r.date)}"></td><td><input aria-label="Descripción" value="${esc(r.text)}" required></td><td><button type="button" class="standard" data-remove-rev>Eliminar</button></td></tr>`
  dialog('Revisiones de plano',`<div class="band">${esc(titleOf(l))}</div><table id="drawingRevisions"><thead><tr><th>N.º</th><th>Fecha</th><th>Descripción</th><th></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table><button class="standard" type="button" id="addRev">Añadir</button> <button class="standard" type="button" id="syncProjRevs">Importar del proyecto</button>　Se imprimen las cuatro últimas revisiones.`,()=>{
   const all=[...modal.querySelectorAll('tbody tr')].map(tr=>{const [num,date,text]=[...tr.querySelectorAll('input')].map(i=>i.value.trim());return {num,date,text}})
   if(new Set(all.map(r=>r.num)).size!==all.length||all.some(r=>!r.num||!r.text))throw Error('Revisa la numeración y la descripción de las revisiones.')
   transact(()=>{l.revisions=all})
  },'Aceptar',640)
  const body=modal.querySelector('tbody')
  body.onclick=e=>{if(e.target.hasAttribute('data-remove-rev'))e.target.closest('tr').remove()}
  modal.querySelector('#addRev').onclick=()=>{
   body.insertAdjacentHTML('beforeend',row({num:String(body.children.length+1).padStart(2,'0'),date:new Date().toLocaleDateString('es-ES'),text:''}))
   body.lastChild.querySelector('[aria-label="Descripción"]').focus()
  }
  modal.querySelector('#syncProjRevs').onclick=()=>{
   const pRevs=doc().extraSettings?.revisions?.items||[]
   if(!pRevs.length)return toast('No hay revisiones definidas en Gestionar → Configuración adicional → Revisiones.')
   body.innerHTML=pRevs.map(r=>row({num:r.num,date:r.date,text:r.desc})).join('')
   toast(`${pRevs.length} revisiones del proyecto importadas.`)
  }
 }
 const available=v=>placeable(doc()).includes(v)&&(isTable(doc(),v)||!sheetOf(doc(),v))
 function selectView(swap=false){
  const list=placeable(doc()).filter(v=>available(v)&&(!swap||v!==current()?.view)),p=current()
  if(!list.length)return toast('No hay vistas disponibles. Duplica una vista antes de colocarla de nuevo.')
  const names=list.map(v=>[v,viewInfo(v)]).filter(([,info])=>!!info.name)
  const opts=names.map(([v,i])=>`<option value="${esc(v)}">${esc(i.type)}　·　${esc(i.name)}</option>`).join('')
  dialog(swap?'Intercambiar vista en plano':'Vistas',
   `<div class="band">Vistas disponibles</div><input id="findDrawing" type="search" placeholder="Buscar…" style="width:100%;margin:6px 0"><select name="source" size="12" style="display:block;width:100%" required>${opts}</select><p>Las vistas colocadas no aparecen aquí. Las tablas se pueden reutilizar.</p>`,v=>{
    if(!available(v.source))throw Error('La vista ya está colocada.')
    if(swap)transact(()=>{p.view=v.source})
    else start(v.source)
   },swap?'Intercambiar':'Añadir vista a plano',460)
  const select=modal.querySelector('select')
  select.selectedIndex=0
  select.ondblclick=()=>modal.querySelector('form').requestSubmit()
  modal.querySelector('#findDrawing').oninput=e=>{
   for(const option of select.options)option.hidden=!option.text.toLowerCase().includes(e.target.value.toLowerCase())
   select.selectedIndex=[...select.options].findIndex(x=>!x.hidden)
  }
 }
 const drawing=()=>document.getElementById('drawingPage')
 function locate(e){
  const svg=drawing(),m=svg.getScreenCTM().inverse()
  const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(m)
  return [x,y]
 }
 function snapped(x,y,ignore=-1){
  const l=layout(),[w,h]=dimensions(l)
  const snap=a=>l.grid?Math.round(a/l.grid)*l.grid:num(a)
  let sx=Math.max(0,Math.min(w,snap(x))),sy=Math.max(0,Math.min(h,snap(y)))
  // Revit 2027.2 Enhanced View Title & Viewport Magnetic Snapping
  const svg=drawing()
  svg?.querySelectorAll('.snapGuide').forEach(n=>n.remove())
  if(!l.grid&&svg){
   for(const [idx,o] of l.ports.entries()){
    if(idx===ignore)continue
    if(Math.abs(o.x-sx)<4){sx=o.x;svg.insertAdjacentHTML('beforeend',`<line class="snapGuide nonprint" x1="${sx}" y1="0" x2="${sx}" y2="${h}"/>`)}
    if(Math.abs(o.y-sy)<4){sy=o.y;svg.insertAdjacentHTML('beforeend',`<line class="snapGuide nonprint" x1="0" y1="${sy}" x2="${w}" y2="${sy}"/>`)}
   }
  }
  return [sx,sy]
 }
 function select(i){
  selected=i
  drawing().querySelectorAll('[data-port]').forEach(n=>n.classList.toggle('picked',i===+n.dataset.port))
  props()
 }
 function start(view){
  select(-1);placing=view
  const [w,h]=dimensions(layout())
  const p=port(view,w/2,h/2,'?')
  const svg=drawing()
  svg.querySelector('.pendingView')?.remove()
  svg.insertAdjacentHTML('beforeend',`<g class="nonprint pendingView" opacity=".55">${graphic(p,-1)}</g>`)
  pending=svg.querySelector('.pendingView g')
  document.getElementById('message').textContent='Haz clic para colocar la vista. Esc para cancelar.'
 }
 function insert(view,x,y){
  if(!available(view))return toast('La vista ya está colocada. Duplica la vista para volver a usarla.')
  const l=layout()
  let n=1
  while(l.ports.some(a=>a.num===String(n)))n++
  selected=l.ports.length;pending=null;placing=''
  transact(()=>l.ports.push(port(view,...snapped(x,y),n)))
 }
 function remove(){
  if(!current())return
  const index=selected;selected=-1
  transact(()=>layout().ports.splice(index,1))
 }
 function jump(){if(current())switchView(current().view)}
 async function whenDrawn(fn){
  const key=S.view,document=doc()
  while(active()&&key===S.view&&document===doc()&&frames.some(f=>f.job)){
   toast('Completando vistas vectoriales…')
   await Promise.all(frames.map(f=>f.job))
   await new Promise(resolve=>requestAnimationFrame(resolve))
  }
  if(active()&&key===S.view&&document===doc())fn()
 }
 function exportSVG(){
  const svg=drawing().cloneNode(true)
  svg.querySelectorAll('.nonprint,.portEdge').forEach(n=>n.remove())
  const l=layout()
  saveBlob(new XMLSerializer().serializeToString(svg),titleOf(l)+'.svg','image/svg+xml')
 }
 function run(k){
  if(k==='sheet'){editPage(true);return true}
  if(!active())return false
  const l=layout()
  switch(k){
   case 'duplicate':editPage(true,true);break
   case 'titleBlock':editPage();break
   case 'revisionSheet':revisions();break
   case 'guide':dialog('Rejilla guía',input('Intervalo (mm)','grid',String(l.grid||'Ninguna'),['Ninguna','1','2','5','10','20','25','50'])+'<p>La rejilla ajusta el centro de las vistas. No se imprime.</p>',v=>transact(()=>{l.grid=Number(v.grid)||0}));break
   case 'viewport':selectView();break
   case 'saveSheet':whenDrawn(exportSVG);break
   case 'print':if(active()){whenDrawn(()=>window.print());break}return false
   case 'sourceView':jump();break
   case 'swapView':if(current())selectView(true);break
   case 'removePort':remove();break
   case 'sheetFit':case 'fit':zoom=1;fit();break
   default:return false
  }
  return true
 }
 function fit(){
  const svg=drawing()
  if(!active()||!svg)return
  const [w,h]=dimensions(layout()),z=Math.min((special.clientWidth-48)/w,(special.clientHeight-46)/h)*zoom
  svg.style.width=Math.max(w*z,32)+'px';svg.style.height=Math.max(h*z,20)+'px'
 }
 function afterDraw(){
  const [w,h]=dimensions(layout())
  let style=document.getElementById('sheetPrintStyle')
  if(!style){style=document.createElement('style');style.id='sheetPrintStyle';document.head.append(style)}
  style.textContent=`@media print{@page{size:${w}mm ${h}mm;margin:0}body:has(#special:not([hidden]) #drawingPage) #drawingPage{width:${w}mm!important;height:${h}mm!important}}`
  fit()
  const outside=layout().ports.some((p,i)=>{
   const a=frames[i],x=p.angle?a.h:a.w,y=p.angle?a.w:a.h
   return p.x-x/2<0||p.x+x/2>w||p.y-y/2<0||p.y+y/2>h
  })
  document.getElementById('message').textContent=outside?'Una vista excede el papel. Cambia la escala en la vista de origen o elige un papel mayor.':'Arrastra vistas desde el navegador. Doble clic abre la vista o edita el título. Supr quita la ventana.'
  if(current())drawing().querySelector(`[data-port="${selected}"]`)?.classList.add('picked')
  if(placing)start(placing)
 }
 function keyboard(k){
  if(!active())return false
  if(k==='ESCAPE'){pending=null;placing='';drag=null;selected=-1;refresh();return true}
  if(!current())return false
  if(k==='DELETE'){remove();return true}
  if(k.startsWith('ARROW')){
   const p=current(),step=layout().grid||1,[x,y]=snapped(p.x+step*((k==='ARROWRIGHT')-(k==='ARROWLEFT')),p.y+step*((k==='ARROWDOWN')-(k==='ARROWUP')))
   transact(()=>{p.x=x;p.y=y});return true
  }
  return false
 }
 browser.addEventListener('dragstart',e=>{
  const v=e.target.closest('[data-leaf]')?.dataset.leaf
  if(!v||!active())return
  if(!available(v)){e.preventDefault();return toast('La vista ya está colocada. Puedes duplicarla desde el navegador.')}
  e.dataTransfer.setData('application/x-gabi-view',v);e.dataTransfer.effectAllowed='copy'
 })
 special.addEventListener('dragover',e=>{if(active()&&e.dataTransfer.types.includes('application/x-gabi-view'))e.preventDefault()})
 special.addEventListener('drop',e=>{
  const v=e.dataTransfer.getData('application/x-gabi-view')
  if(!v||!active())return
  e.preventDefault();insert(v,...locate(e))
 })
 special.addEventListener('pointerdown',e=>{
  if(!active()||e.button!==0||!e.target.closest('#drawingPage'))return
  if(placing){insert(placing,...locate(e));return}
  const n=e.target.closest('[data-port]')
  select(n?+n.dataset.port:-1)
  if(!current())return
  const [x,y]=locate(e),p=current()
  drag={n,x:x-p.x,y:y-p.y,start:[e.clientX,e.clientY],id:e.pointerId}
  n.setPointerCapture(e.pointerId)
 })
 special.addEventListener('pointermove',e=>{
  if(!active()||(!drag&&!pending))return
  const [x,y]=locate(e)
  if(pending)pending.setAttribute('transform',tr(...snapped(x,y)))
  if(!drag||Math.hypot(e.clientX-drag.start[0],e.clientY-drag.start[1])<3)return
  drag.point=snapped(x-drag.x,y-drag.y,selected)
  drag.n.setAttribute('transform',tr(...drag.point)+' rotate('+current().angle+')')
 })
 special.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const pos=drag.point
  drag=null
  if(pos&&current())transact(()=>{[current().x,current().y]=pos})
 })
 special.addEventListener('pointercancel',()=>{if(drag){drag=null;refresh()}})
 special.addEventListener('dblclick',e=>{
  if(!active()||!current())return
  const p=current()
  if(e.target.closest('[data-caption]'))dialog('Título de vista',input('Título en plano','caption',p.title||viewInfo(p.view).name),v=>transact(()=>{p.title=v.caption.trim()}))
  else jump()
 })
 special.addEventListener('wheel',e=>{
  if(!active())return
  e.preventDefault()
  const svg=drawing(),old=svg.getBoundingClientRect()
  zoom=Math.max(.35,Math.min(10,zoom*(e.deltaY<0?1.18:1/1.18)));fit()
  const next=svg.getBoundingClientRect(),r=next.width/old.width
  special.scrollLeft+=next.left-e.clientX+(e.clientX-old.left)*r
  special.scrollTop+=next.top-e.clientY+(e.clientY-old.top)*r
 },{passive:false})
 new ResizeObserver(fit).observe(special)
 return {reset,run,keyboard,propertyGrid,toolbar,page,field,afterDraw}
}

