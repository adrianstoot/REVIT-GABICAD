// Manage tab: Object Styles, Shared/Global/Service Parameters, Transfer Standards, Purge Unused, Structural/MEP/Panel Settings, 16 Additional Settings, Location/Coords/Position, Design Options, Generative Design & Macros.
import {linePens,defaultPens} from './pen-table.js'
import {add,get,len,angle,along,make,kinds,validate,annotation} from './model.js'
import {esc,num} from './plan.js'
import {parsePATFile,SAMPLE_PAT_FILE} from './docs-executive.js'
import {parseShared,sharedText} from './metadata-engine.js'
import {solve} from './formulas.js'

export const aecParamLibrary=[
 {name:'COBie_AssetType',kind:'Texto',group:'COBie / ISO 19650',cats:['door','window','machine','panel','light','plumbing']},
 {name:'FireRating',kind:'Texto',group:'Normativa / PCI',cats:['wall','door','window','floor','column']},
 {name:'AcousticRating_dB',kind:'Número',group:'Acústica',cats:['wall','door','window','floor']},
 {name:'ThermalTransmittance_U',kind:'Número',group:'Energía',cats:['wall','window','roof','floor']},
 {name:'EmbodiedCarbon_kgCO2e',kind:'Número',group:'Sostenibilidad (Revit 2027)',cats:['wall','floor','roof','column','beam','footing']},
 {name:'IsExternal',kind:'Sí/No',group:'IFC Pset_Common',cats:['wall','door','window','roof','glass']},
 {name:'LoadBearing',kind:'Sí/No',group:'IFC Pset_Common',cats:['wall','column','beam','floor','footing']},
 {name:'AssemblyCode_Uniformat',kind:'Texto',group:'Clasificación',cats:['wall','floor','roof','door','window','column','beam']}
]

export function ensureDesignOptions(d){
 d.designOptions??={active:'Modelo principal',sets:[{id:1,name:'Conjunto de opciones 1',options:[{id:11,name:'Opción 1 (Principal)',primary:true},{id:12,name:'Opción 2',primary:false}]}]}
 return d.designOptions
}

export function applyGlobalParams(d){
 if(!d.globalParams?.length)return
 const env={}
 for(const g of d.globalParams)env[g.name]=String(g.formula||g.value||'0')
 let solved={}
 try{solved=solve(env)}catch{return}
 for(const g of d.globalParams)if(Number.isFinite(solved[g.name]))g.computed=solved[g.name]
 for(const e of d.items){
  if(!e.globalLinks)continue
  for(const [field,gName] of Object.entries(e.globalLinks)){
   const val=solved[gName]
   if(Number.isFinite(val)&&val>0&&['h','w','off'].includes(field))e[field]=val
  }
 }
}

export function manageCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,choose,refresh,read,saveBlob,begin,status}){
 // 1. Object Styles
 if(k==='objectstyle'){
  d.objectStyles??={}
  const cats=Object.keys(kinds).filter(c=>!annotation(c)||['grid','dim','text','room','detail'].includes(c)).slice(0,26)
  return dialog('Estilos de objeto (Object Styles)',
   `<div class="band">Grosores (1–16), color y patrón de línea por categoría</div>
   <div class="list"><table><thead><tr><th>Categoría</th><th>Proy.</th><th>Corte</th><th>Color</th><th>Patrón</th></tr></thead><tbody>
   ${cats.map(c=>{
    const st=d.objectStyles[c]||{proj:1,cut:4,color:'#1a1a1a',pat:'Sólida'}
    return `<tr><td>${esc(kinds[c][0])}</td><td><input type="number" min="1" max="16" name="p_${c}" value="${st.proj}" style="width:46px"></td><td><input type="number" min="1" max="16" name="c_${c}" value="${st.cut}" style="width:46px"></td><td><input type="color" name="col_${c}" value="${st.color}"></td><td><select name="pat_${c}">${['Sólida','Discontinua','Trazo-punto','Oculta'].map(p=>`<option ${p===st.pat?'selected':''}>${p}</option>`).join('')}</select></td></tr>`
   }).join('')}
   </tbody></table></div>`,
   v=>transact(()=>{
    for(const c of cats)d.objectStyles[c]={proj:+v['p_'+c]||1,cut:+v['c_'+c]||4,color:v['col_'+c]||'#1a1a1a',pat:v['pat_'+c]||'Sólida'}
   }),'Aceptar',740)
 }

 // 2. Shared Parameters (with Revit .txt import/export + GUIDs)
 if(k==='sharedParams'){
  d.sharedParams??=[]
  const openSP=()=>{
   dialog('Parámetros compartidos (GUID · Formato .txt de Revit)',
    `<div class="band">Definiciones compartidas (${d.sharedParams.length})</div>
    <div class="list" style="max-height:150px"><table><thead><tr><th>Nombre</th><th>Grupo</th><th>Tipo</th><th>GUID</th></tr></thead><tbody>
    ${d.sharedParams.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.group)}</td><td>${esc(p.kind)}</td><td style="font-family:Consolas,monospace;font-size:10px">${esc(p.guid)}</td></tr>`).join('')||'<tr><td colspan="4">Sin parámetros compartidos. Crea uno o importa un .txt de Revit.</td></tr>'}
    </tbody></table></div>
    <div class="band">Nuevo parámetro compartido</div>`+
    input('Nombre','name','')+
    input('Grupo','group','General',['General','Arquitectura','Estructura','MEP','IFC / COBie'])+
    input('Tipo de datos','kind','Texto',['Texto','Número','Sí/No'])+
    check('Añadir también como Parámetro de proyecto a Muros, Puertas y Ventanas','bind',true)+
    `<div style="margin-top:8px;display:flex;gap:6px"><button type="button" class="standard" id="expSharedTxt">Exportar .txt Revit</button><button type="button" class="standard" id="impSharedTxt">Importar .txt…</button></div>`,
    v=>{
     if(!v.name.trim())return
     if(d.sharedParams.some(p=>p.name.toLowerCase()===v.name.trim().toLowerCase())||d.parameters.some(p=>p.name.toLowerCase()===v.name.trim().toLowerCase()))throw Error('Ya existe una definición con ese nombre.')
     const guid=crypto.randomUUID()
     transact(()=>{
      d.sharedParams.push({guid,name:v.name.trim(),group:v.group,kind:v.kind})
      if(v.bind&&!d.parameters.some(p=>p.name===v.name.trim())){
       d.parameters.push({id:'p'+(++d.seq),name:v.name.trim(),kind:v.kind,shared:false,guid,categories:['wall','door','window','floor','column','beam']})
      }
     },'Añadir parámetro compartido')
    },'Aceptar',660)
   const expBtn=modal.querySelector('#expSharedTxt')
   if(expBtn)expBtn.onclick=()=>{
    saveBlob(sharedText(d.sharedParams),d.name+'-SharedParameters.txt','text/plain;charset=utf-8')
    toast(`Archivo Revit Shared Parameters .txt exportado (${d.sharedParams.length} parámetros).`)
   }
   const impBtn=modal.querySelector('#impSharedTxt')
   if(impBtn)impBtn.onclick=()=>read('.txt',raw=>{
    const imported=parseShared(raw,d.sharedParams)
    if(!imported.length)return toast('No se encontraron definiciones *PARAM nuevas en el archivo .txt.')
    transact(()=>{d.sharedParams.push(...imported)},'Importar parámetros compartidos')
    toast(`Importados ${imported.length} parámetro(s) compartidos desde .txt Revit.`)
    openSP()
   })
  }
  openSP()
  return true
 }

 // 3. Global Parameters (Formula-driven & bindable to element properties!)
 if(k==='globalParams'){
  d.globalParams??=[
   {name:'Altura_Planta',formula:'3.30',computed:3.3,desc:'Altura entre niveles estándar'},
   {name:'Espesor_Fachada',formula:'0.25',computed:.25,desc:'Espesor muro exterior'}
  ]
  return dialog('Parámetros globales (Fórmulas de proyecto)',
   `<div class="band">Parámetros globales activos (${d.globalParams.length})</div>
   <div class="list" style="max-height:160px"><table><thead><tr><th>Nombre</th><th>Fórmula / Valor (m)</th><th>Resultado</th><th>Descripción</th></tr></thead><tbody>
   ${d.globalParams.map((g,i)=>`<tr><td><b>${esc(g.name)}</b></td><td><input name="gf_${i}" value="${esc(g.formula)}"></td><td>${num(g.computed??0,3)}</td><td>${esc(g.desc||'')}</td></tr>`).join('')}
   </tbody></table></div>
   <div class="band">Añadir nuevo parámetro global</div>`+
   input('Nombre (identificador sin espacios)','newName','')+
   input('Valor o fórmula (ej. Altura_Planta - 0.30)','newFormula','2.70')+
   input('Descripción','newDesc',''),
   v=>transact(()=>{
    d.globalParams.forEach((g,i)=>{if(v['gf_'+i]!=null)g.formula=v['gf_'+i].trim()})
    if(v.newName.trim()){
     const nm=v.newName.trim().replace(/\s+/g,'_')
     d.globalParams.push({name:nm,formula:v.newFormula.trim()||'1',computed:1,desc:v.newDesc.trim()})
    }
    applyGlobalParams(d)
    toast('Parámetros globales recalculados y propagados al modelo.')
   }),'Aplicar',680)
 }

 // 4. Parameters Service
 if(k==='parametersService'){
  return dialog('Servicio de parámetros (Biblioteca estándar AEC / ISO 19650 / COBie)',
   `<div class="band">Seleccione los parámetros estándar para cargar en el proyecto</div>
   <div class="list">${aecParamLibrary.map((p,i)=>check(`${p.name} (${p.kind}) · ${p.group}`,'ps_'+i,!d.parameters.some(x=>x.name===p.name))).join('')}</div>`,
   v=>{
    let added=0
    transact(()=>{
     aecParamLibrary.forEach((p,i)=>{
      if(v['ps_'+i]&&!d.parameters.some(x=>x.name===p.name)){
       d.parameters.push({id:'p'+(++d.seq),name:p.name,kind:p.kind,shared:false,guid:crypto.randomUUID(),categories:p.cats.filter(c=>Object.hasOwn(kinds,c))})
       added++
      }
     })
    })
    toast(`Servicio de parámetros: ${added} parámetro(s) cargados.`)
   },'Añadir al proyecto',580)
 }

 // 5. Transfer Project Standards
 if(k==='transfer'){
  return dialog('Transferir normas de proyecto',
   '<div class="band">Copiar normas desde otro archivo .gbi o plantilla estándar 2027</div>'+
   check('Materiales y activos de carbono','mats',true)+
   check('Estilos de objeto y grosores de línea','styles',true)+
   check('Plantillas de vista y filtros','templates',true)+
   check('Parámetros de proyecto y globales','params',true)+
   check('Configuración de fases','phases',false)+
   input('Origen','src','Normas estándar GABI 2027 (ISO 19650)',['Normas estándar GABI 2027 (ISO 19650)','Cargar desde archivo .gbi…']),
   v=>{
    if(v.src.startsWith('Cargar')){
     setTimeout(()=>read('.gbi,.json',raw=>{
      const other=validate(JSON.parse(raw))
      transact(()=>{
       if(v.mats)Object.assign(d.colors,other.colors)
       if(v.styles&&other.objectStyles)d.objectStyles={...d.objectStyles,...other.objectStyles}
       if(v.templates&&other.templates)d.templates=[...(d.templates||[]),...other.templates]
       if(v.params&&other.parameters)for(const p of other.parameters)if(!d.parameters.some(x=>x.name===p.name))d.parameters.push({...p,id:'p'+(++d.seq)})
      })
      toast('Normas de proyecto transferidas.')
     }),0)
     return
    }
    transact(()=>{
     if(v.mats)Object.assign(d.colors,{'Hormigón visto':'#b8b9b4','Acero corten':'#9b4d2b','Madera CLT':'#cfa36e','Vidrio bajo emisivo':'#84c1d8'})
     if(v.params)for(const p of aecParamLibrary.slice(0,3))if(!d.parameters.some(x=>x.name===p.name))d.parameters.push({id:'p'+(++d.seq),name:p.name,kind:p.kind,shared:false,categories:p.cats})
    })
    toast('Normas estándar GABI 2027 transferidas.')
   },'Transferir',530)
 }

 // 6. Purge Unused
 if(k==='purge'){
  const usedMats=new Set(d.items.flatMap(e=>[e.mat,...(e.layers||[]).map(l=>l.mat),...(e.solids||[]).map(s=>s.mat)]))
  const unusedMats=Object.keys(d.colors).filter(m=>!usedMats.has(m))
  const usedFams=new Set(d.items.map(e=>e.type))
  const unusedFams=(d.families||[]).filter(f=>!usedFams.has(f.type))
  const usedTpls=new Set(Object.values(d.views).map(v=>v.template).filter(Boolean))
  const unusedTpls=(d.templates||[]).filter(t=>!usedTpls.has(t.id))
  const total=unusedMats.length+unusedFams.length+unusedTpls.length
  return dialog('Limpiar elementos no utilizados (Purge Unused)',
   `<div class="band">Elementos sin uso detectados: ${total}</div>
   <div class="list">
    ${unusedMats.map((m,i)=>check(`Material · ${m}`,'um_'+i,true)).join('')}
    ${unusedFams.map((f,i)=>check(`Familia · ${f.type}`,'uf_'+i,true)).join('')}
    ${unusedTpls.map((t,i)=>check(`Plantilla de vista · ${t.name}`,'ut_'+i,true)).join('')}
    ${!total?'<p style="padding:10px">El proyecto está limpio: no hay elementos no utilizados.</p>':''}
   </div>`,
   total?v=>{
    let count=0
    transact(()=>{
     unusedMats.forEach((m,i)=>{if(v['um_'+i]&&Object.keys(d.colors).length>1){delete d.colors[m];count++}})
     d.families=(d.families||[]).filter(f=>!unusedFams.some((u,i)=>u===f&&v['uf_'+i]&&(count++,true)))
     d.templates=(d.templates||[]).filter(t=>!unusedTpls.some((u,i)=>u===t&&v['ut_'+i]&&(count++,true)))
    })
    toast(`Limpieza completada: ${count} elemento(s) eliminados.`)
   }:null,'Limpiar seleccionados',540)
 }

 // 7. Structural, MEP, Panel Templates & Additional Settings
 if(k==='structuralSettings'){
  const s=d.structuralSettings||{code:'Eurocódigo 2 / CTE DB-SE',cutback:20,analyticalCheck:true,autoUpdateAna:true}
  return dialog('Configuración estructural',
   input('Normativa de referencia','code',s.code,['Eurocódigo 2 / CTE DB-SE','ACI 318-25','AISC 360-22','BS EN 1993'])+
   input('Retranqueo automático de vigas (mm)','cutback',s.cutback)+
   check('Comprobación automática de coherencia analítica','analyticalCheck',s.analyticalCheck)+
   check('Actualizar modelo analítico al editar modelo físico (Revit 2027)','autoUpdateAna',s.autoUpdateAna),
   v=>transact(()=>{d.structuralSettings={code:v.code,cutback:+v.cutback||20,analyticalCheck:!!v.analyticalCheck,autoUpdateAna:!!v.autoUpdateAna}}),'Aceptar',520)
 }
 if(k==='mepSettings'){
  const s=d.mepSettings||{airDensity:1.2,airVisc:1.81e-5,waterTemp:20,voltage:230,freq:50,riseDrop:'Símbolo relleno'}
  return dialog('Configuración MEP (Mecánica, Fontanería y Electricidad)',
   '<div class="band">Climatización y Fontanería</div>'+
   input('Densidad aire (kg/m³)','airDensity',s.airDensity)+
   input('Temperatura agua (°C)','waterTemp',s.waterTemp)+
   '<div class="band">Configuración eléctrica</div>'+
   input('Tensión nominal fase-neutro (V)','voltage',s.voltage)+
   input('Frecuencia de red (Hz)','freq',s.freq,['50','60'])+
   input('Símbolo subida/bajada','riseDrop',s.riseDrop,['Símbolo relleno','Símbolo contorno','Cruz']),
   v=>transact(()=>{d.mepSettings={...s,airDensity:+v.airDensity||1.2,waterTemp:+v.waterTemp||20,voltage:+v.voltage||230,freq:+v.freq||50,riseDrop:v.riseDrop}}),'Aceptar',520)
 }
 if(k==='panelTemplates'){
  const pt=d.panelTemplates||[{name:'Cuadro general trifásico (2 columnas)',cols:2,slots:24,showDemand:true},{name:'Cuadro alumbrado monofásico (1 columna)',cols:1,slots:12,showDemand:true}]
  return dialog('Plantillas de tabla de planificación de paneles',
   `<div class="list">${pt.map(t=>`<p style="margin:5px 8px"><b>${esc(t.name)}</b> · ${t.cols} col. · ${t.slots} polos</p>`).join('')}</div>`+
   input('Nueva plantilla','name','')+
   input('Número máximo de circuitos','slots',24)+
   check('Mostrar factor de demanda y totales por fase','showDemand',true),
   v=>{
    if(!v.name.trim())return
    transact(()=>{d.panelTemplates=[...pt,{name:v.name.trim(),cols:2,slots:+v.slots||24,showDemand:!!v.showDemand}]})
   },'Aceptar',520)
 }

 // 8. Additional Settings Sub-Commands
 if(k.startsWith('addSet_')){
  const sub=k.slice(7)
  if(sub==='sun'){
   const loc=d.location||{city:'Madrid, España',lat:40.42,lon:-3.70,date:'2026-06-21',time:'13:00',azimuth:165,altitude:68}
   return dialog('Configuración de sol (SU)',
    input('Tipo de estudio solar','mode','Estático',['Estático','Un día','Varios días','Iluminación'])+
    input('Fecha','date',loc.date)+
    input('Hora','time',loc.time)+
    input('Azimut solar (°)','azimuth',loc.azimuth)+
    input('Altitud solar (°)','altitude',loc.altitude)+
    check('Activar trayectoria solar en 3D','sunPath',S.sunPath),
    v=>{
     S.sunPath=!!v.sunPath
     transact(()=>{d.location={...loc,date:v.date,time:v.time,azimuth:+v.azimuth||165,altitude:Math.max(5,Math.min(89,+v.altitude||68))}})
     refresh()
    },'Aplicar',480)
  }
  if(sub==='fill'){
   d.fillPatterns??=[{name:'Diagonal 45°',kind:'Diseño',angle:45,spacing:2},{name:'Hormigón',kind:'Diseño',angle:0,spacing:3},{name:'Ladrillo común',kind:'Modelo',angle:0,spacing:10}]
   dialog('Patrones de relleno (Rotación personalizada + Importación .pat · Revit 2027)',
    `<div class="list" style="max-height:140px">${d.fillPatterns.map(p=>`<p style="margin:4px 8px"><b>${esc(p.name)}</b> (${esc(p.kind)}) · Ángulo ${p.angle}° · Paso ${p.spacing} mm</p>`).join('')}${(d.customPatterns||[]).map(cp=>`<p style="margin:4px 8px;color:#1864ab"><b>.PAT · ${esc(cp.name)}</b> — ${esc(cp.desc)} (${cp.lines.length} familias de líneas)</p>`).join('')}</div>`+
    input('Nombre del patrón','name','Diagonal rotada 30°')+
    input('Tipo','kind','Diseño',['Diseño','Modelo'])+
    input('Ángulo de rotación (°) · 2027.1','angle',30)+
    input('Espaciado (mm)','spacing',2.5)+
    '<div class="row" style="margin-top:6px"><button type="button" id="impPatBtn" class="standard">Importar archivo .pat (AutoCAD/Revit)</button></div>',
    v=>transact(()=>{d.fillPatterns.push({name:v.name.trim()||'Patrón nuevo',kind:v.kind,angle:+v.angle||0,spacing:+v.spacing||2})}),'Guardar patrón',560)
   const bPat=document.querySelector('#modal #impPatBtn')
   if(bPat)bPat.onclick=()=>{
    const raw=prompt('Pega el contenido de un archivo .pat estándar de AutoCAD / Revit:',SAMPLE_PAT_FILE)
    if(!raw?.trim())return
    const parsed=parsePATFile(raw)
    if(parsed.length)transact(()=>{d.customPatterns=[...(d.customPatterns||[]),...parsed]},'Importar patrones .pat')
   }
   return true
  }
  if(sub==='weights'){
   const scales=[10,20,25,50,100,200,500],sc=Number(String(S.scale||100).split(':').pop())||100
   if(!scales.includes(sc))scales.push(sc)
   const fields=(key,values)=>values.map((mm,i)=>input('Pluma '+(i+1)+' (mm)','lw_'+key+'_'+i,mm)).join('')
   const keys=[0,...scales]
   const content=keys.map(key=>`<details ${key===sc?'open':''}><summary>${key?'Escala 1 : '+key:'General'}</summary>
    ${key?check('Usar grosores específicos','use_'+key,!!d.scaleWeights?.[key]):''}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:6px">${fields(key,key?linePens(d,key):d.lineWeights||defaultPens)}</div></details>`).join('')
   return dialog('Grosores de línea por escala · Plumas 1–16',content,v=>{
    const row=key=>Array.from({length:16},(_,i)=>{
     const n=Number(String(v['lw_'+key+'_'+i]).replace(',','.'))
     if(!Number.isFinite(n)||n<=0||n>25)throw Error('Indica grosores mayores de 0 y hasta 25 mm.')
     return n
    })
    const general=row(0),table=Object.fromEntries(scales.filter(key=>v['use_'+key]).map(key=>[key,row(key)]))
    transact(()=>{d.lineWeights=general;d.scaleWeights=table})
   },'Aceptar',580)
  }
  d.extraSettings??={}
  if(sub==='revisions'){
   const cur=d.extraSettings.revisions?.items||[{num:'01',date:new Date().toLocaleDateString('es-ES'),desc:'Emisión inicial de proyecto',issued:false}]
   const rowHtml=r=>`<tr><td><input aria-label="N.º" value="${esc(r.num)}" style="width:48px"></td><td><input aria-label="Fecha" value="${esc(r.date)}" style="width:92px"></td><td><input aria-label="Descripción" value="${esc(r.desc)}" style="width:240px"></td><td><input type="checkbox" aria-label="Emitida" ${r.issued?'checked':''}></td><td><button type="button" class="standard" data-delrev>Quitar</button></td></tr>`
   dialog('Versiones / Revisiones de plano (Proyecto)',
    `<div class="band">Tabla global de revisiones (vinculada a cuadros de rotulación de planos)</div>
    <div class="list"><table id="projRevsTbl"><thead><tr><th>N.º</th><th>Fecha</th><th>Descripción</th><th>Emitida</th><th></th></tr></thead><tbody>${cur.map(rowHtml).join('')}</tbody></table></div>
    <button type="button" class="standard" id="addProjRev">+ Añadir revisión</button>`,
    ()=>{
     const items=[...modal.querySelectorAll('#projRevsTbl tbody tr')].map(tr=>{
      const ins=[...tr.querySelectorAll('input')]
      return {num:ins[0].value.trim(),date:ins[1].value.trim(),desc:ins[2].value.trim(),issued:ins[3].checked}
     }).filter(r=>r.num&&r.desc)
     transact(()=>{d.extraSettings.revisions={items}},'Revisiones de proyecto')
     toast(`${items.length} revisión(es) guardadas y sincronizadas con los planos.`)
    },'Aceptar',640)
   const tb=modal.querySelector('#projRevsTbl tbody')
   tb.onclick=ev=>{if(ev.target.hasAttribute('data-delrev'))ev.target.closest('tr').remove()}
   modal.querySelector('#addProjRev').onclick=()=>tb.insertAdjacentHTML('beforeend',rowHtml({num:String(tb.children.length+1).padStart(2,'0'),date:new Date().toLocaleDateString('es-ES'),desc:'Revisión de coordinación',issued:false}))
   return true
  }
  if(sub==='halftone'){
   const ht=typeof d.extraSettings.halftone==='object'?d.extraSettings.halftone:{brightness:40,underlayPat:'Discontinua'}
   return dialog('Tramado / Subyacente (Halftone / Underlay)',
    '<div class="band">Control real de opacidad en vistas 2D y 3D</div>'+
    input('Brillo / Opacidad de tramado (10–90 %)','brightness',ht.brightness??40)+
    input('Patrón de línea del subyacente (Underlay)','underlayPat',ht.underlayPat||'Discontinua',['Discontinua','Trazo-punto','Oculta','Punteada','Sólida']),
    v=>transact(()=>{
     d.extraSettings.halftone={brightness:Math.max(10,Math.min(90,Number(v.brightness)||40)),underlayPat:v.underlayPat}
     toast('Tramado / Subyacente actualizado al '+d.extraSettings.halftone.brightness+'%.')
    },'Tramado y subyacente'),'Aplicar',480)
  }
  if(sub==='tempDims'){
   const td=typeof d.extraSettings.tempDims==='object'?d.extraSettings.tempDims:{walls:'Ejes',openings:'Centros'}
   return dialog('Propiedades de cotas temporales',
    '<div class="band">Referencias medidas al seleccionar elementos en planta</div>'+
    input('Muros','walls',td.walls||'Ejes',['Ejes','Caras','Caras de núcleo'])+
    input('Puertas y ventanas','openings',td.openings||'Centros',['Centros','Huecos']),
    v=>transact(()=>{
     d.extraSettings.tempDims={walls:v.walls,openings:v.openings}
     toast(`Cotas temporales: Muros por ${v.walls}, Huecos por ${v.openings}.`)
    },'Cotas temporales'),'Aplicar',480)
  }
  if(sub==='lineStyles'){
   const items=d.extraSettings.lineStyles?.items||[
    {name:'Líneas finas',weight:1,color:'#1a1a1a',pat:'Sólida'},
    {name:'Líneas medias',weight:3,color:'#1a1a1a',pat:'Sólida'},
    {name:'Líneas anchas',weight:5,color:'#1a1a1a',pat:'Sólida'},
    {name:'Demolición roja',weight:2,color:'#e03131',pat:'Discontinua'},
    {name:'Eje constructivo',weight:1,color:'#1971c2',pat:'Trazo-punto'}
   ]
   return dialog('Estilos de línea (Line Styles)',
    `<div class="band">Estilos disponibles en Tipo de línea (LW) y líneas de detalle</div>
    <div class="list" style="max-height:175px"><table><thead><tr><th>Nombre</th><th>Grosor</th><th>Color</th><th>Patrón</th></tr></thead><tbody>
    ${items.map((x,i)=>`<tr><td>${esc(x.name)}</td><td><input type="number" min="1" max="16" name="w_${i}" value="${x.weight}" style="width:46px"></td><td><input type="color" name="c_${i}" value="${x.color}"></td><td><select name="p_${i}">${['Sólida','Discontinua','Trazo-punto','Oculta','Punteada'].map(p=>`<option ${p===x.pat?'selected':''}>${p}</option>`).join('')}</select></td></tr>`).join('')}
    </tbody></table></div>
    <div class="band">Añadir nuevo estilo de línea</div>`+
    input('Nombre del estilo','newName','')+
    input('Grosor (1–16)','newW',3)+
    `<label><span>Color</span><input type="color" name="newCol" value="#2b8a3e"></label>`+
    input('Patrón','newPat','Discontinua',['Sólida','Discontinua','Trazo-punto','Oculta','Punteada']),
    v=>transact(()=>{
     const next=items.map((x,i)=>({...x,weight:Math.max(1,Math.min(16,+v['w_'+i]||x.weight)),color:v['c_'+i]||x.color,pat:v['p_'+i]||x.pat}))
     if(v.newName.trim()&&!next.some(x=>x.name===v.newName.trim()))next.push({name:v.newName.trim(),weight:Math.max(1,Math.min(16,+v.newW||3)),color:v.newCol||'#2b8a3e',pat:v.newPat})
     d.extraSettings.lineStyles={items:next}
     toast(`Estilos de línea actualizados (${next.length} estilos disponibles en LW).`)
    },'Estilos de línea'),'Aceptar',640)
  }
  if(sub==='linePatterns'){
   const pats=d.extraSettings.linePatterns?.items||[{name:'Sólida',dash:''},{name:'Discontinua',dash:'6 3'},{name:'Trazo-punto',dash:'12 4 2 4'},{name:'Oculta',dash:'4 3'},{name:'Punteada',dash:'2 3'}]
   return dialog('Patrones de línea (Line Patterns)',
    `<div class="list" style="max-height:150px"><table><thead><tr><th>Nombre</th><th>Secuencia trazo/espacio (px)</th><th>Vista previa</th></tr></thead><tbody>
    ${pats.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.dash||'Continua')}</td><td><svg width="110" height="14"><line x1="2" y1="7" x2="108" y2="7" stroke="#1a1a1a" stroke-width="1.6" ${p.dash?`stroke-dasharray="${esc(p.dash)}"`:''}/></svg></td></tr>`).join('')}
    </tbody></table></div>`+
    input('Nuevo patrón','name','')+
    input('Trazo y espacio (ej. 10 4 2 4)','dash','10 4 2 4'),
    v=>transact(()=>{
     const next=[...pats]
     if(v.name.trim())next.push({name:v.name.trim(),dash:v.dash.trim()})
     d.extraSettings.linePatterns={items:next}
    },'Patrones de línea'),'Aceptar',560)
  }
  if(sub==='arrowheads'){
   const curA=d.extraSettings.arrowheads?.style||'Diagonal 3mm'
   return dialog('Puntas de flecha (Arrowheads)',
    '<div class="band">Estilo de extremo aplicado a todas las cotas en planta</div>'+
    input('Estilo de marca de cota','style',curA,['Diagonal 3mm','Flecha rellena 30°','Punto relleno','Caja']),
    v=>transact(()=>{
     d.extraSettings.arrowheads={style:v.style}
     toast('Estilo de puntas de flecha aplicado: '+v.style)
    },'Puntas de flecha'),'Aplicar',460)
  }
  if(sub==='calloutTag'||sub==='elevTag'||sub==='secTag'){
   const lbls={calloutTag:'Etiquetas de llamada',elevTag:'Etiquetas de alzado',secTag:'Etiquetas de sección'}
   const cfg=typeof d.extraSettings[sub]==='object'?d.extraSettings[sub]:{shape:'Circular',radius:sub==='calloutTag'?11:9.5,color:'#1971c2'}
   return dialog(lbls[sub],
    '<div class="band">Gráficos de extremo de símbolo en planos de planta</div>'+
    input('Forma de cabeza','shape',cfg.shape||'Circular',['Circular','Cuadrado'])+
    input('Radio del símbolo (px)','radius',cfg.radius??10)+
    `<label><span>Color de etiqueta</span><input type="color" name="color" value="${esc(cfg.color||'#1971c2')}"></label>`,
    v=>transact(()=>{
     d.extraSettings[sub]={shape:v.shape,radius:Math.max(6,Math.min(18,Number(v.radius)||10)),color:v.color||'#1971c2'}
     toast(`${lbls[sub]} actualizadas en todas las plantas.`)
    },lbls[sub]),'Aplicar',460)
  }
  if(sub==='analysis'){
   const curSt=d.extraSettings.analysis?.style||'Mapa de calor espectral'
   return dialog('Estilos de visualización de análisis (FEA / Energía)',
    '<div class="band">Paleta activa para el mapa de calor 3D de aprovechamiento estructural</div>'+
    input('Esquema de colores FEA','style',curSt,['Mapa de calor espectral','Bicolor OK/Fallo','Escala térmica']),
    v=>transact(()=>{
     d.extraSettings.analysis={style:v.style}
     toast('Estilo de visualización de análisis: '+v.style)
    },'Estilo de análisis'),'Aplicar',480)
  }
  if(sub==='assemblyCode'){
   const uniformat=['A10 Cimentaciones','B10 Superestructura','B20 Cerramiento exterior','B30 Cubiertas','C10 Particiones interiores','D20 Fontanería','D30 Climatización HVAC','D50 Electricidad','G20 Mejoras de emplazamiento']
   const curAc=d.extraSettings.assemblyCode?.defaultCode||uniformat[2]
   return dialog('Código de montaje (Uniformat II)',
    `<div class="band">Clasificación constructiva del proyecto${selected.length?' · '+selected.length+' elemento(s) seleccionado(s)':''}</div>`+
    input('Código Uniformat II','code',curAc,uniformat)+
    (selected.length?check(`Asignar código a los ${selected.length} elemento(s) seleccionados`,'assignSel',true):''),
    v=>transact(()=>{
     d.extraSettings.assemblyCode={defaultCode:v.code}
     if(v.assignSel&&selected.length)for(const e of selected)if(!e.pin)e.assemblyCode=v.code
     toast(v.assignSel&&selected.length?`Código «${v.code}» asignado a ${selected.length} elemento(s).`:`Código de montaje por defecto: ${v.code}`)
    },'Código de montaje'),'Aplicar',520)
  }
  return true
 }

 // 9. Location, Shared Coordinates & Position
 if(k==='place'){
  const loc=d.location||{city:'Madrid, España',lat:40.4168,lon:-3.7038,tz:'UTC+1',azimuth:165,altitude:62}
  const cities={'Madrid, España':[40.4168,-3.7038],'Barcelona, España':[41.3874,2.1686],'Ciudad de México':[19.4326,-99.1332],'Buenos Aires':[-34.6037,-58.3816],'Bogotá':[4.7110,-74.0721],'Nueva York':[40.7128,-74.0060],'Londres':[51.5072,-0.1276]}
  return dialog('Ubicación del proyecto (Geolocalización · Forma 2027.3)',
   input('Ciudad predefinida','preset',loc.city,Object.keys(cities))+
   input('Latitud (°)','lat',loc.lat)+
   input('Longitud (°)','lon',loc.lon)+
   input('Zona horaria','tz',loc.tz),
   v=>{
    const [plat,plon]=cities[v.preset]||[+v.lat,+v.lon]
    transact(()=>{d.location={...loc,city:v.preset,lat:Number(v.lat)||plat,lon:Number(v.lon)||plon,tz:v.tz}})
    toast(`Ubicación actualizada: ${v.preset}.`)
   },'Aceptar',480)
 }
 if(k==='coordinates'||k.startsWith('coord_')){
  const c=d.coords||{n:0,e:0,elev:0,trueNorth:0,shared:false}
  return dialog('Coordenadas compartidas del proyecto',
   `<div class="band">Punto base del proyecto (⊕) y Punto de reconocimiento (△)</div>`+
   input('Código EPSG','epsg',c.epsg||'')+input('Norte / Sur N (m)','n',c.n)+
   input('Este / Oeste E (m)','e',c.e)+
   input('Elevación absoluta (m)','elev',c.elev)+
   input('Ángulo respecto al Norte real (°)','trueNorth',c.trueNorth)+
   check('Coordenadas compartidas publicadas','shared',c.shared),
   v=>transact(()=>{const epsg=v.epsg.trim().toUpperCase().replace(/^EPSG:\s*/,'');if(epsg&&!/^\d{4,6}$/.test(epsg))throw Error('Indica el código EPSG numérico.');const [n,e,elev,trueNorth]=[v.n,v.e,v.elev,v.trueNorth].map(s=>Number(s.replace(',','.')));if(![n,e,elev,trueNorth].every(Number.isFinite))throw Error('Coordenadas no válidas.');d.coords={n,e,elev,trueNorth,epsg:epsg?'EPSG:'+epsg:'',shared:!!v.shared};toast('Coordenadas compartidas actualizadas.')}),'Aplicar',500)
 }
 if(k==='position'||k.startsWith('pos_')){
  const op=k==='pos_rotTrue'?'Rotar norte real':k==='pos_rotProj'?'Rotar norte de proyecto':k==='pos_mirror'?'Reflejar proyecto':'Volver a ubicar proyecto'
  return dialog('Posición del proyecto · '+op,
   input('Operación','op',op,['Volver a ubicar proyecto','Rotar norte real','Rotar norte de proyecto','Reflejar proyecto'])+
   input('Desplazamiento ΔX / ΔE (m)','dx',0)+
   input('Desplazamiento ΔZ / ΔN (m)','dz',0)+
   input('Ángulo de giro (°)','ang',0),
   v=>transact(()=>{
    const dx=Number(String(v.dx).replace(',','.'))||0,dz=Number(String(v.dz).replace(',','.'))||0,ang=(Number(String(v.ang).replace(',','.'))||0)*Math.PI/180
    if(v.op==='Rotar norte real'){d.coords={...(d.coords||{n:0,e:0,elev:0,trueNorth:0}),trueNorth:((d.coords?.trueNorth||0)+(Number(v.ang)||0))%360};return}
    for(const e of d.items){
     if(e.host)continue
     if(v.op==='Reflejar proyecto'){e.a[0]=-e.a[0];if(e.b)e.b[0]=-e.b[0];else e.rot=Math.PI-(e.rot||0)}
     else if(v.op==='Rotar norte de proyecto'&&ang){
      const rot=p=>[p[0]*Math.cos(ang)-p[1]*Math.sin(ang),p[0]*Math.sin(ang)+p[1]*Math.cos(ang)]
      e.a=rot(e.a);if(e.b)e.b=rot(e.b);else e.rot=(e.rot||0)+ang
     }else{e.a[0]+=dx;e.a[1]+=dz;if(e.b){e.b[0]+=dx;e.b[1]+=dz}}
    }
   }),'Aplicar',480)
 }

 // 10. Design Options
 if(k==='designOptions'){
  const opt=ensureDesignOptions(d)
  const flat=['Modelo principal',...opt.sets.flatMap(s=>s.options.map(o=>`${s.name} : ${o.name}`))]
  return dialog('Opciones de diseño (Design Options)',
   `<div class="band">Opción de diseño activa: <b>${esc(opt.active)}</b></div>`+
   input('Activar opción para edición','active',opt.active,flat)+
   `<div class="band">Añadir nueva opción al Conjunto 1</div>`+
   input('Nombre de nueva opción','newOpt','')+
   input('Convertir opción en principal','makePrimary','Sin cambios',['Sin cambios',...opt.sets[0].options.map(o=>o.name)]),
   v=>transact(()=>{
    if(v.newOpt.trim())opt.sets[0].options.push({id:++d.seq,name:v.newOpt.trim(),primary:false})
    if(v.makePrimary!=='Sin cambios')for(const o of opt.sets[0].options)o.primary=o.name===v.makePrimary
    opt.active=v.active
    toast('Opción de diseño activa: '+opt.active)
   }),'Aceptar',540)
 }
 if(k==='designAdd'){
  const opt=ensureDesignOptions(d)
  if(!selected.length){toast('Seleccione primero uno o varios elementos para añadir a un conjunto de opciones.');return true}
  const choices=opt.sets.flatMap(s=>s.options.map(o=>`${s.name} : ${o.name}`))
  return dialog('Añadir a conjunto de opciones de diseño',
   `<p>Se añadirán <b>${selected.length}</b> elemento(s) a la opción seleccionada:</p>`+
   input('Opción destino','target',choices[0],choices),
   v=>transact(()=>{for(const e of selected)e.designOption=v.target;toast(`Elementos asignados a «${v.target}».`)}),'Aceptar')
 }
 if(k==='designPick'){
  const opt=ensureDesignOptions(d)
  if(selected[0]?.designOption){
   transact(()=>{opt.active=selected[0].designOption})
   toast('Editando opción de diseño: '+opt.active)
   return true
  }
  begin('designPick');status('Haga clic en un elemento de una opción de diseño para activarla.')
  return true
 }

 // 11. Generative Design
 if(k==='studyNew'||k==='studyOpen'){
  d.studies??=[]
  if(k==='studyNew'){
   return dialog('Diseño generativo · Crear estudio',
    '<div class="band">Optimización paramétrica multi-objetivo</div>'+
    input('Tipo de estudio','kind','Distribución de pilares y vanos estructurales',['Distribución de pilares y vanos estructurales','Optimización de volumetría (Masa + Luz natural)','Distribución de plazas de aparcamiento'])+
    input('Número de soluciones a generar','sols',12)+
    input('Luz mínima (m)','minSpan',4)+
    input('Luz máxima (m)','maxSpan',7.5)+
    input('Objetivo principal','goal','Minimizar carbono embebido y maximizar luz',['Minimizar carbono embebido y maximizar luz','Maximizar superficie útil','Minimizar coste estructural']),
    v=>{
     const n=Math.max(4,Math.min(30,parseInt(v.sols)||12))
     const outcomes=Array.from({length:n},(_,i)=>{
      const span=Number(v.minSpan||4)+(Number(v.maxSpan||7.5)-Number(v.minSpan||4))*(i/(n-1))
      const cols=Math.max(4,Math.round(16/span)*Math.round(10/span))
      const carbon=Math.round(18000+cols*420+span*span*380)
      const daylight=Math.min(98,Math.round(58+span*4.8+(i%3)*2))
      return {id:i+1,span:Number(span.toFixed(2)),cols,carbon,daylight,score:Math.round(daylight*1.2-carbon/500)}
     }).sort((a,b)=>b.score-a.score)
     transact(()=>{d.studies.unshift({id:Date.now(),name:v.kind,at:new Date().toLocaleTimeString('es-ES'),outcomes})})
     setTimeout(()=>manageCommand('studyOpen',d,selected,S,{dialog,modal,transact,input,check,toast,choose,refresh,read,saveBlob,begin,status}),20)
    },'Generar resultados',540)
  }
  const study=d.studies[0]
  if(!study){
   return dialog('Explorar resultados · Diseño generativo','<p>No hay estudios generados todavía. Crea un estudio en Gestionar → Crear estudio.</p>',()=>setTimeout(()=>manageCommand('studyNew',d,selected,S,{dialog,modal,transact,input,check,toast,choose,refresh,read,saveBlob,begin,status}),20),'Crear estudio ahora',480)
  }
  const pts=study.outcomes
  const minC=Math.min(...pts.map(p=>p.carbon)),maxC=Math.max(...pts.map(p=>p.carbon))+1
  const dots=pts.map((p,i)=>{
   const cx=35+(p.carbon-minC)/(maxC-minC)*320,cy=145-(p.daylight-50)/50*125
   return `<circle cx="${cx}" cy="${cy}" r="${i===0?7:5}" fill="${i===0?'#2f9e44':'#1c7ed6'}" stroke="white" stroke-width="1.5"><title>#${p.id} Luz ${p.span}m · ${p.carbon} kgCO2e · Luz natural ${p.daylight}%</title></circle>`
  }).join('')
  return dialog('Explorar resultados · '+study.name,
   `<div class="band">Diagrama de Pareto (Carbono vs. Luz natural) · ${pts.length} soluciones</div>
   <svg width="390" height="165" viewBox="0 0 390 165" style="width:100%;background:white;border:1px solid var(--border)">
    <path d="M30 10V150H375" stroke="#555" fill="none"/>
    <text x="200" y="162" font-size="10" text-anchor="middle" fill="#444">Carbono embebido (kgCO₂e) →</text>
    <text x="12" y="80" font-size="10" transform="rotate(-90 12 80)" text-anchor="middle" fill="#444">Luz natural (%) →</text>
    ${dots}
   </svg>
   <div class="list" style="max-height:150px"><table><thead><tr><th>Sel</th><th>Sol.</th><th>Luz (m)</th><th>Pilares</th><th>Carbono</th><th>Luz Nat.</th></tr></thead><tbody>
   ${pts.map((p,i)=>`<tr><td><input type="radio" name="pick" value="${i}" ${i===0?'checked':''}></td><td>#${p.id}</td><td>${p.span}</td><td>${p.cols}</td><td>${p.carbon} kg</td><td>${p.daylight}%</td></tr>`).join('')}
   </tbody></table></div>`,
   v=>{
    const win=pts[+v.pick||0]
    transact(()=>{
     const ids=[]
     const nx=Math.max(2,Math.round(14/win.span)),nz=Math.max(2,Math.round(8/win.span))
     for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      ids.push(add(d,make('column',S.level,{a:[-7+i*(14/nx),-4+j*(8/nz)],w:.3,h:3,mat:'Hormigón',type:`Pilar Generativo #${win.id}`})).id)
     }
     S.ids=ids
    })
    toast(`Solución #${win.id} aplicada al modelo BIM (luz ${win.span} m).`)
   },'Aplicar solución al modelo',680)
 }

 // 12. Macro Manager & Macro Security
 if(k==='macroSecurity'){
  const sec=d.macroSecurity||'Preguntar antes de habilitar macros'
  return dialog('Seguridad de macros',
   input('Nivel de seguridad de macros de aplicación y documento','level',sec,['Habilitar todas las macros (sandbox local)','Preguntar antes de habilitar macros','Deshabilitar todas las macros sin notificación']),
   v=>transact(()=>{d.macroSecurity=v.level}),'Aceptar',480)
 }
 if(k==='macroManager'){
  d.macros??=[
   {name:'RenumerarPuertas',desc:'Asigna marcas P-01, P-02… a todas las puertas',code:'let n=1;\nfor(const e of doc.items.filter(i=>i.k==="door")){\n  e.mark="P-"+String(n++).padStart(2,"0");\n}\nreturn "Puertas renumeradas: "+(n-1);'},
   {name:'CrearPilarCentral',desc:'Coloca un pilar estructural en el origen (0,0)',code:'const p=api.add("column",0,{a:[0,0],w:0.35,h:3.3,mat:"Hormigón",type:"Pilar Macro 350×350"});\nreturn "Pilar creado ID "+p.id;'}
  ]
  const openMacro=(activeName)=>{
   const curM=d.macros.find(m=>m.name===activeName)||d.macros[0]
   dialog('Administrador de macros (GABI API)',
    `<div class="band">Macros del proyecto (${d.macros.length})</div>
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
     <select name="sel" style="flex:1">${d.macros.map(m=>`<option ${m.name===curM.name?'selected':''}>${esc(m.name)}</option>`).join('')}</select>
     <button type="button" class="standard" id="newMacroBtn">+ Nueva macro</button>
     <button type="button" class="standard" id="delMacroBtn">Eliminar</button>
    </div>
    <label><span>Código JS (recibe <code>doc</code> y <code>api</code>)</span></label>
    <textarea name="code" rows="7" style="width:100%;font-family:Consolas,monospace;font-size:12px">${esc(curM.code)}</textarea>
    <p class="muted"><code>api.add(kind, level, props)</code> añade elementos dentro de una transacción deshacible.</p>`,
    v=>{
     if(d.macroSecurity?.startsWith('Deshabilitar'))throw Error('Las macros están deshabilitadas en Seguridad de macros.')
     let result=''
     transact(()=>{
      const m=d.macros.find(x=>x.name===v.sel);if(m)m.code=v.code
      const api={add:(kind,lvl,opts)=>add(d,make(kind,lvl,opts))}
      const fn=new Function('doc','api',v.code)
      result=String(fn(d,api)??'Macro ejecutada.')
     },'Macro: '+v.sel)
     toast(result)
    },'Ejecutar macro',660)
   const sel=modal.querySelector('[name=sel]'),ta=modal.querySelector('[name=code]')
   let prevName=sel.value
   sel.onchange=()=>{
    const old=d.macros.find(m=>m.name===prevName);if(old)old.code=ta.value
    prevName=sel.value
    const next=d.macros.find(m=>m.name===sel.value)
    if(next)ta.value=next.code
   }
   modal.querySelector('#newMacroBtn').onclick=()=>{
    const name='Macro_'+(d.macros.length+1)
    d.macros.push({name,desc:'Macro personalizada',code:'// Modifica el modelo BIM con doc y api\nreturn "Elementos en proyecto: "+doc.items.length;'})
    openMacro(name)
   }
   modal.querySelector('#delMacroBtn').onclick=()=>{
    if(d.macros.length<=1)return toast('Debe permanecer al menos una macro.')
    d.macros=d.macros.filter(m=>m.name!==sel.value)
    openMacro(d.macros[0].name)
   }
  }
  openMacro(d.macros[0].name)
  return true
 }
 return false
}
