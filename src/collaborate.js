// Worksharing, Worksets, Sync with Central, Editing Requests, Copy/Monitor, Coordination Review, Reconcile Hosting, Publish Settings & Revit 2027 Docked Issues Panel.
import {get,kinds} from './model.js'
import {esc} from './plan.js'
import {persist} from './workspace.js'
import {exportBCFXml,parseBCFXml} from './interop-revit.js'

export function ensureWorksharing(d){
 d.worksharing??={enabled:false,active:'Subproyecto 1',grayInactive:false,worksets:[
  {id:1,name:'Niveles y rejillas compartidos',editable:true,owner:'',open:true,visible:true},
  {id:2,name:'Subproyecto 1',editable:true,owner:'',open:true,visible:true}
 ],requests:[],log:[],monitored:[],coordRules:{wall:'Muro básico',column:'Pilar rectangular',floor:'Forjado de hormigón',grid:'Eje',level:'Nivel'},publishSets:[{name:'Conjunto de entrega',views:['three','p0','sheet']}]}
 return d.worksharing
}

export function collaborateCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,choose,refresh,snapshot,switchView,collabSync}){
 const ws=ensureWorksharing(d)
 const user=d.info.autor||'Usuario'
 const st=collabSync?.getStatus?.()||{transport:'Local',wsState:'disconnected',wsUrl:'',peers:[],locks:[],centralRev:0}
 if(k==='collab'){
  const defUrl=ws.wsUrl||st.wsUrl||(typeof location!=='undefined'&&['http:','https:'].includes(location.protocol)?(location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws/collab':'ws://127.0.0.1:48727/ws/collab')
  return dialog('Colaborar en modelo compartido (Worksharing · LAN WebSocket Multi-PC)',
   `<div class="band">Estado: ${ws.enabled?'Compartición activa':'Proyecto individual'} · Transporte: <b>${esc(st.transport)}</b> (${st.peers.length+1} usuario(s) en línea · Rev. central #${st.centralRev})</div>`+
   input('Modo de colaboración','mode',ws.mode||'Servidor Central LAN WebSocket (Multi-PC)',['Servidor Central LAN WebSocket (Multi-PC)','En red local / Navegador (Archivo Central)','En GABI Docs / Forma Cloud (Simulado)'])+
   input('URL Servidor WebSocket LAN / Central','wsUrl',defUrl)+
   input('Subproyecto para niveles y rejillas','wsGrid',ws.worksets[0]?.name||'Niveles y rejillas compartidos')+
   input('Subproyecto por defecto de elementos','wsMain',ws.worksets[1]?.name||'Subproyecto 1')+
   `<p class="muted">En red de oficina, ejecuta <code>node server.cjs --lan</code> en el PC servidor y conecta los demás equipos usando <code>ws://&lt;IP-LAN&gt;:48727/ws/collab</code>. Los cambios se sincronizan en tiempo real con CRDT sin conflictos.</p>`,
   v=>{
    S._collabJoined=true
    transact(()=>{
     ws.enabled=true
     ws.mode=v.mode
     ws.wsUrl=(v.wsUrl||'').trim()
     ws.worksets[0].name=v.wsGrid.trim()||'Niveles y rejillas compartidos'
     ws.worksets[1].name=v.wsMain.trim()||'Subproyecto 1'
     ws.worksets[0].owner=ws.worksets[1].owner=user
     ws.active=ws.worksets[1].name
     for(const e of d.items)e.workset??=e.k==='grid'?ws.worksets[0].name:ws.worksets[1].name
     ws.log.unshift({at:new Date().toLocaleTimeString('es-ES'),user,action:'Compartición LAN activada ('+(ws.wsUrl||v.mode)+')'})
    })
    collabSync?.connect(d.name,user,ws.wsUrl)
    persist(snapshot(),'version').catch(()=>{})
    toast('Compartición LAN multi-PC activada ('+(ws.wsUrl||'BroadcastChannel')+').')
   },ws.enabled?'Actualizar':'Activar compartición',580)
 }
 if(k==='users'){
  return dialog('Subproyectos (Worksets)',
   `<div class="band">Subproyecto activo: <b>${esc(ws.active)}</b> · Compartición: ${ws.enabled?'Activa':'Listo para activar'} · ${st.locks.length} bloqueos activos</div>
   <div class="list"><table><thead><tr><th>Nombre</th><th>Editable</th><th>Propietario</th><th>Visible</th></tr></thead><tbody>
   ${ws.worksets.map((w,i)=>`<tr><td>${esc(w.name)}</td><td><input type="checkbox" name="ed_${i}" ${w.editable?'checked':''}></td><td>${esc(w.owner||'—')}</td><td><input type="checkbox" name="vis_${i}" ${w.visible?'checked':''}></td></tr>`).join('')}
   </tbody></table></div>`+
   input('Subproyecto activo','active',ws.active,ws.worksets.map(w=>w.name))+
   input('Crear nuevo subproyecto','newWs','')+
   check('Atenuar subproyectos inactivos en vista','gray',ws.grayInactive)+
   (selected.length?check(`Mover ${selected.length} elemento(s) seleccionados al subproyecto activo`,'moveSel',true):''),
   v=>transact(()=>{
    ws.enabled=true
    ws.worksets.forEach((w,i)=>{w.editable=!!v['ed_'+i];w.readonly=!w.editable;w.visible=!!v['vis_'+i];w.owner=w.editable?user:'Solo lectura'})
    if(v.newWs.trim()&&!ws.worksets.some(w=>w.name===v.newWs.trim())){
     ws.worksets.push({id:ws.worksets.length+1,name:v.newWs.trim(),editable:true,owner:user,open:true,visible:true})
    }
    ws.active=v.active
    ws.grayInactive=!!v.gray
    if(v.moveSel)for(const e of selected)e.workset=ws.active
   }),'Aceptar',620)
 }
 if(k==='sync'){
  return dialog('Sincronizar con archivo central',
   `<div class="band">Modelo central: ${esc(d.name)}.gbi · ${esc(st.transport)} · Rev. #${st.centralRev} · ${st.peers.length+1} en línea</div>`+
   check('Compactar modelo central','compact',true)+
   check('Ceder subproyectos y elementos prestados','relinquish',true)+
   check('Guardar copia local después de sincronizar','saveLocal',true)+
   input('Comentario de sincronización','comment','Actualización de coordinación'),
   v=>{
    transact(()=>{
     ws.enabled=true
     if(v.relinquish)ws.worksets.forEach(w=>{w.editable=false;w.readonly=false;w.owner=''})
     ws.log.unshift({at:new Date().toLocaleTimeString('es-ES'),user,action:'Sincronizar con central: '+(v.comment||'Sin comentario')})
    })
    const snap=snapshot()
    collabSync?.syncCentral(snap,v.comment||'',!!v.relinquish)
    persist(snap,'version').catch(()=>{})
    toast('Sincronizado con el archivo central ('+st.transport+').')
   },'Sincronizar ahora',520)
 }
 if(k==='reload'){
  transact(()=>{
   ws.enabled=true
   ws.log.unshift({at:new Date().toLocaleTimeString('es-ES'),user,action:'Volver a cargar lo más reciente ('+st.transport+')'})
  })
  collabSync?.reloadLatest()
  toast('Solicitud de carga del modelo central enviada ('+st.transport+').')
  return true
 }
 if(k==='relinquish'){
  transact(()=>{
   ws.worksets.forEach(w=>{w.editable=false;w.readonly=false;w.owner=''})
   ws.log.unshift({at:new Date().toLocaleTimeString('es-ES'),user,action:'Ceder todo lo mío'})
  })
  collabSync?.relinquishAll()
  toast('Todos los subproyectos y elementos propios han sido cedidos.')
  return true
 }
 if(k==='requests'){
  return dialog('Solicitudes de edición',
   `<div class="band">Solicitudes pendientes (${ws.requests.length}) · Bloqueos en red (${st.locks.length})</div>
   <div class="list" style="max-height:150px">${ws.requests.map((r,i)=>`<p style="margin:5px 8px"><b>${esc(r.from)}</b> solicita <code>${esc(r.target)}</code> — <i>${esc(r.status)}</i></p>`).join('')||'<p style="padding:8px">Sin solicitudes de edición pendientes.</p>'}</div>`+
   input('Nueva solicitud de préstamo (Elemento / Subproyecto)','target',selected[0]?'Elemento ID '+selected[0].id:ws.active)+
   input('Acción sobre pendientes','act','Conceder todas',['Conceder todas','Denegar todas','Registrar nueva solicitud']),
   v=>transact(()=>{
    if(v.act.startsWith('Registrar')){
     ws.requests.push({from:user,target:v.target,status:'Pendiente',at:new Date().toLocaleTimeString('es-ES')})
     collabSync?.requestBorrow(selected.length?selected.map(e=>e.id):[0],user)
    }else{
     ws.requests.forEach(r=>r.status=v.act.startsWith('Conceder')?'Concedida':'Denegada')
     collabSync?.replyBorrow(selected.map(e=>e.id),v.act.startsWith('Conceder'),user)
    }
   }),'Aplicar',540)
 }
 if(k==='workMonitor'){
  const rows=ws.log.map(l=>`<tr><td>${esc(l.at)}</td><td>${esc(l.user)}</td><td>${esc(l.action)}</td></tr>`).join('')
  const peerRows=[{user:user+' (Tú)',ip:'local',selectedIds:S.ids||[]},...st.peers].map(p=>`<tr><td><b>${esc(p.user)}</b></td><td><code>${esc(p.ip||'local')}</code></td><td>${(p.selectedIds||[]).length} elem.</td></tr>`).join('')
  return dialog('Monitor de compartición de proyecto (Worksharing Monitor · LAN)',
   `<div class="band">Transporte: <b>${esc(st.transport)}</b> · ${esc(st.wsUrl||'Solo navegador local')} · Rev. Central #${st.centralRev} · ${st.locks.length} bloqueos</div>
   <div style="font-size:11px;font-weight:700;margin:6px 0 3px">Equipos conectados en tiempo real (${st.peers.length+1})</div>
   <div class="list" style="max-height:110px"><table><thead><tr><th>Usuario</th><th>IP / Equipo</th><th>Selección</th></tr></thead><tbody>${peerRows}</tbody></table></div>
   <div style="font-size:11px;font-weight:700;margin:8px 0 3px">Registro de sincronización</div>
   <div class="list" style="max-height:170px"><table><thead><tr><th>Hora</th><th>Usuario</th><th>Operación</th></tr></thead><tbody>${rows||'<tr><td colspan="3">Sin eventos registrados. Ejecuta Colaborar o Sincronizar.</td></tr>'}</tbody></table></div>`,
   null,'',680)
 }
 if(k==='publish'){
  const allViews=['three','mep','p0','p1','south','north','east','west','section','schedule','quant','sheet',...Object.keys(d.views)]
  const uniq=[...new Set(allViews)]
  const activeSet=ws.publishSets[0]||{name:'Conjunto de publicación',views:['three','p0','sheet']}
  return dialog('Configuración de publicación (Forma / Web / PDF)',
   input('Nombre del conjunto','name',activeSet.name)+
   `<div class="band">Vistas y planos incluidos</div><div class="list" style="max-height:220px">${uniq.map(v=>check(v+(d.views[v]?.name?' · '+d.views[v].name:''),'pub_'+v,activeSet.views.includes(v))).join('')}</div>`,
   v=>transact(()=>{
    const views=uniq.filter(key=>v['pub_'+key])
    ws.publishSets=[{name:v.name.trim()||'Conjunto 1',views}]
    toast(`Configuración de publicación guardada (${views.length} vistas/planos).`)
   }),'Guardar y cerrar',540)
 }
 if(k==='monitor'){
  const candidates=d.items.filter(e=>['grid','wall','column','floor'].includes(e.k))
  return dialog('Copiar / Supervisar (Copy/Monitor)',
   `<div class="band">Elementos supervisados actualmente: ${ws.monitored.length}</div>
   <p>Supervisa rejillas, niveles, muros, pilares y suelos para detectar desplazamientos o cambios de tipo en la revisión de coordinación.</p>`+
   check('Supervisar todas las rejillas ('+d.items.filter(e=>e.k==='grid').length+')','grids',true)+
   check('Supervisar muros estructurales y fachada ('+d.items.filter(e=>e.k==='wall').length+')','walls',true)+
   check('Supervisar pilares ('+d.items.filter(e=>e.k==='column').length+')','cols',true),
   v=>transact(()=>{
    const pick=candidates.filter(e=>e.k==='grid'&&v.grids||e.k==='wall'&&v.walls||e.k==='column'&&v.cols)
    ws.monitored=pick.map(e=>({id:e.id,k:e.k,type:e.type,a:e.a.slice(),b:e.b?.slice(),h:e.h}))
    toast(`Copiar/Supervisar activo sobre ${ws.monitored.length} elementos.`)
   }),'Supervisar',520)
 }
 if(k==='compare'){
  const diffs=[]
  for(const m of ws.monitored){
   const cur=get(d,m.id)
   if(!cur)diffs.push({id:m.id,issue:'Elemento supervisado eliminado',action:'Aceptar diferencia'})
   else if(cur.type!==m.type)diffs.push({id:m.id,issue:`Cambio de tipo (${m.type} → ${cur.type})`,action:'Modificar'})
   else if(Math.hypot(cur.a[0]-m.a[0],cur.a[1]-m.a[1])>.001)diffs.push({id:m.id,issue:'Elemento desplazado',action:'Aplazar'})
  }
  return dialog('Revisión de coordinación (Coordination Review)',
   `<div class="band">Alertas de elementos supervisados: ${diffs.length} (de ${ws.monitored.length} supervisados)</div>
   <div class="list"><table><thead><tr><th>ID</th><th>Incidencia detectada</th><th>Acción</th></tr></thead><tbody>
   ${diffs.map(x=>`<tr><td>${x.id}</td><td>${esc(x.issue)}</td><td>${esc(x.action)}</td></tr>`).join('')||'<tr><td colspan="3">Sin conflictos en elementos supervisados. Usa Copiar/Supervisar para registrar referencias.</td></tr>'}
   </tbody></table></div>`,
   diffs.length?()=>transact(()=>{ws.monitored=ws.monitored.filter(m=>get(d,m.id)).map(m=>{const c=get(d,m.id);return {id:c.id,k:c.k,type:c.type,a:c.a.slice(),b:c.b?.slice(),h:c.h}});toast('Revisión de coordinación conciliada.')}):null,'Aceptar cambios',640)
 }
 if(k==='coordConfig'){
  return dialog('Configuración de coordinación (Mapeo de categorías)',
   input('Muros vinculados →','wall',ws.coordRules.wall)+
   input('Pilares vinculados →','column',ws.coordRules.column)+
   input('Forjados vinculados →','floor',ws.coordRules.floor)+
   input('Rejillas →','grid',ws.coordRules.grid),
   v=>transact(()=>{ws.coordRules={...ws.coordRules,...v}}),'Guardar')
 }
 if(k==='reconcile'){
  const orphans=d.items.filter(e=>(e.host&&!get(d,e.host))||(e.wallHost&&!get(d,e.wallHost))||(e.targetId&&!get(d,e.targetId)))
  return dialog('Reconciliar anfitrión (Reconcile Hosting)',
   `<div class="band">Elementos huérfanos detectados: ${orphans.length}</div>
   <div class="list">${orphans.map(e=>`<p style="margin:4px 8px">ID ${e.id} · ${esc(kinds[e.k][0])} · ${esc(e.type)}</p>`).join('')||'<p style="padding:8px">Todos los elementos alojados tienen anfitrión válido.</p>'}</div>`,
   orphans.length?()=>transact(()=>{
    for(const o of orphans){delete o.wallHost;delete o.targetId;if(o.host&&!get(d,o.host))d.items=d.items.filter(x=>x.id!==o.id)}
    toast('Anfitriones reconciliados.')
   }):null,'Reconciliar',520)
 }
 return false
}

// Revit 2027 Integrated Issues Panel (Dockable Right Panel + 3D/2D Pins)
export function renderIssuesPanel(d,S,{transact,dialog,input,choose,switchView,refresh,toast}){
 const panel=document.getElementById('issuesPane')
 if(!panel)return
 d.issues??=(d.notes||[]).map((txt,i)=>({id:i+1,title:txt,status:'Abierta',type:'Coordinación',assignee:d.info.autor||'Equipo BIM',elementId:null,p:[0,0],l:0,date:new Date().toLocaleDateString('es-ES')}))
 const statusColors={Abierta:'#f08c00','En curso':'#1c7ed6',Cerrada:'#2f9e44'}
 panel.innerHTML=`<div class="bar"><span>Incidencias · Forma 2027 (${d.issues.length})</span><button data-c="issues">×</button></div>
 <div style="padding:6px;display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--line)">
  <button type="button" class="standard primary" id="newIssueBtn" style="flex:1">+ Crear incidencia</button>
  <button type="button" class="standard" id="togglePinsBtn" title="Mostrar/ocultar chinchetas">${S.showIssuePins!==false?'Chinchetas ✓':'Chinchetas'}</button>
  <button type="button" class="standard" id="expBcfBtn" title="Exportar BCF 3.0 XML">Exp. BCF</button>
  <button type="button" class="standard" id="impBcfBtn" title="Importar BCF 3.0 XML">Imp. BCF</button>
 </div>
 <div class="list" style="flex:1;border:0;max-height:none">
  ${d.issues.map((is,i)=>`<div class="issueCard" data-issue="${i}" style="border-left:4px solid ${statusColors[is.status]||'#f08c00'};padding:6px 8px;border-bottom:1px solid var(--line);cursor:pointer">
   <div style="display:flex;justify-content:space-between;font-weight:600"><span>#${is.id} ${esc(is.title)}</span><small>${esc(is.status)}</small></div>
   <div class="muted" style="font-size:11px">${esc(is.type)} · ${esc(is.assignee)} · ${esc(is.date)}${is.elementId?' · ID '+is.elementId:''}</div>
  </div>`).join('')||'<p class="muted" style="padding:10px">Sin incidencias registradas. Pulsa «+ Crear incidencia».</p>'}
 </div>`
 panel.querySelector('#togglePinsBtn').onclick=()=>{S.showIssuePins=S.showIssuePins===false;refresh()}
 panel.querySelector('#expBcfBtn').onclick=()=>{
  const xml=exportBCFXml(d)
  const blob=new Blob([xml],{type:'application/xml'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(d.name||'proyecto')+'.bcf.xml';a.click()
  toast('Incidencias exportadas en formato buildingSMART BCF 3.0 XML.')
 }
 panel.querySelector('#impBcfBtn').onclick=()=>{
  const sample=exportBCFXml(d)
  const raw=prompt('Pega un archivo BCF 2.1 / 3.0 XML para importar incidencias:',sample)
  if(!raw?.trim())return
  const imported=parseBCFXml(raw)
  if(imported.length){
   transact(()=>{d.issues=[...(d.issues||[]),...imported.map((is,i)=>({...is,id:(d.issues?.at(-1)?.id||0)+i+1}))]},'Importar BCF')
   renderIssuesPanel(d,S,{transact,dialog,input,choose,switchView,refresh,toast});refresh()
   toast(`Importadas ${imported.length} incidencias BCF.`)
  }
 }
 panel.querySelector('#newIssueBtn').onclick=()=>{
  const sel=S.ids[0]?get(d,S.ids[0]):null
  dialog('Crear incidencia (Forma / Revit 2027)',
   input('Título de la incidencia','title','Revisar interferencia en nivel '+(S.level+1))+
   input('Tipo','type','Coordinación',['Coordinación','Choque / Interferencia','Diseño','Calidad','Seguridad'])+
   input('Estado','status','Abierta',['Abierta','En curso','Cerrada'])+
   input('Asignado a','assignee',d.info.autor||'Equipo BIM'),
   v=>{
    if(!v.title.trim())throw Error('Indique el título de la incidencia.')
    transact(()=>{
     d.issues.push({id:(d.issues.at(-1)?.id||0)+1,title:v.title.trim(),type:v.type,status:v.status,assignee:v.assignee.trim(),elementId:sel?.id||null,p:sel?sel.a.slice():[0,0],l:sel?.l??S.level,date:new Date().toLocaleDateString('es-ES')})
     d.notes.push(v.title.trim())
    })
    renderIssuesPanel(d,S,{transact,dialog,input,choose,switchView,refresh,toast})
    refresh()
   },'Crear',480)
 }
 panel.querySelectorAll('[data-issue]').forEach(card=>{
  card.onclick=()=>{
   const is=d.issues[+card.dataset.issue]
   if(!is)return
   if(is.elementId&&get(d,is.elementId)){switchView('p'+get(d,is.elementId).l);choose([is.elementId])}
   else dialog('Detalle de incidencia #'+is.id,
    input('Título','title',is.title)+input('Estado','status',is.status,['Abierta','En curso','Cerrada'])+input('Asignado a','assignee',is.assignee),
    v=>{transact(()=>{is.title=v.title;is.status=v.status;is.assignee=v.assignee});renderIssuesPanel(d,S,{transact,dialog,input,choose,switchView,refresh,toast})},'Guardar')
  }
 })
}
