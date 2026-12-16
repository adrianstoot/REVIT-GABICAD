// Structural Analytical Model (Revit 2027), MEP Pressure Loss Reports, P&ID, Sanitary, Riser (2027), System-Zones, Energy/Carbon Simulation & A* Path of Travel.
import {frameDialog} from './frame-ui.js'
import {add,get,len,angle,along,dist,make,kinds,height} from './model.js'
import {esc,num,areaOf} from './plan.js'
import {domain,network,connections,systemNames} from './services.js'
import {netArea,layered} from './layers.js'
import {propagateMEP,runStructuralFEM} from './fem-mep.js'
import {computeMEPCriticalPath} from './engineering-real.js'

export const embodiedCarbonFactors={
 'Hormigón':320,'Acero':14500,'Aluminio':18000,'Ladrillo':420,'Vidrio':3500,'Roble':-450,'Cedro':-480,
 'Enlucido blanco':240,'Mortero':280,'Aislamiento':95,'Piedra':180,'Cobre':28000,'Grafito':1200,'Arena':40
}

export function analyzeCommand(k,d,selected,S,ctx){
 const {dialog,modal,transact,input,check,toast,begin,status,choose,refresh,saveBlob,switchView,isPlan}=ctx
 const cur=selected[0]
 // 1. Structural Analytical Model
 if(['member','anaPanel','anaLink','boundary','loads'].includes(k)){
  if(k==='boundary'){
   return dialog('Condiciones de contorno analíticas (Revit 2027)',
    input('Tipo de apoyo','support','Empotramiento (Fijo)',['Empotramiento (Fijo)','Articulado (Pinned)','Deslizadera (Roller)','Resorte elástico (Personalizado)'])+
    input('Aplicación','scope','Punto / Nodo',['Punto / Nodo','Línea','Área']),
    v=>begin('boundary',{type:v.support,supportType:v.support,w:.38,h:.26,mat:'Rojo',label:v.support.split(' ')[0]}),'Colocar apoyo',470)
  }
  if(k==='loads'){
   return dialog('Cargas estructurales (Revit 2027)',
    input('Tipo de carga','ltype','Carga lineal (kN/m)',['Carga puntual (kN)','Carga lineal (kN/m)','Carga superficial (kN/m²)'])+
    input('Caso de carga','loadCase','Peso propio (DL)',['Peso propio (DL)','Sobrecarga de uso (LL)','Viento (WL)','Nieve (SL)','Sismo (EQ)'])+
    input('Magnitud Fz (kN)','fz','-10,0'),
    v=>{
     const fz=Number(String(v.fz).replace(',','.'))||-10
     begin('loads',{type:`${v.ltype} · ${v.loadCase}`,loadCase:v.loadCase,fz,w:.14,h:.85,mat:'Rojo',label:`${num(fz,1)} kN`})
    },'Colocar carga',480)
  }
  if(k==='anaPanel'){
   return dialog('Panel analítico estructural (Revit 2027)',
    input('Rol estructural','role','Forjado estructural',['Forjado estructural','Muro de cortante','Panel de cerramiento (Cladding · 2027)'])+
    input('Espesor núcleo físico (mm)','thick',250)+
    check('Transferencia de cargas laterales (Cladding)','cladding',false),
    v=>begin('anaPanel',{type:v.role,h:(Number(v.thick)||250)/1000,cladding:!!v.cladding||v.role.includes('Cladding'),mat:'Azul'}),'Dibujar panel',490)
  }
  begin(k,{mat:k==='anaLink'?'Rojo':'Azul',type:k==='member'?'Miembro analítico 1D':'Vínculo analítico rígido'})
  return true
 }
 if(k==='automation'){
  const physCols=d.items.filter(e=>e.k==='column'),physBeams=d.items.filter(e=>['beam','brace','truss'].includes(e.k))
  const physWalls=d.items.filter(e=>e.k==='wall'),physFloors=d.items.filter(e=>['floor','roof'].includes(e.k))
  const grids=d.items.filter(e=>e.k==='grid')
  dialog('Modelo analítico y resultados estructurales',
   `<div class="band">Análisis matricial de pórticos</div>
   <p>Asigna apoyos y cargas a las barras del proyecto. Calcula desplazamientos, reacciones y esfuerzos con 6 grados de libertad por nudo.</p>
   <button id="openFrame" class="standard" type="button" style="min-height:28px">Pórtico 3D · Cargas y cálculo…</button>
   <div class="band" style="margin-top:12px">Generación física → analítica y estimación por barra</div>
   <p>Elementos físicos detectados: <b>${physCols.length}</b> pilares, <b>${physBeams.length}</b> vigas, <b>${physWalls.length}</b> muros, <b>${physFloors.length}</b> forjados, <b>${grids.length}</b> rejillas.</p>`+
   input('Origen de automatización','mode','Desde elementos físicos (Auto-actualizar)',['Desde elementos físicos (Auto-actualizar)','En intersecciones de rejillas (Revit 2027.1)','Solo calcular esfuerzos FEA y ver resultados'])+
   input('Combinación de cargas','combo','ELU',['ELU','ELS','Viento'])+
   check('Usar espesor de núcleo físico en paneles (Revit 2027)','useCore',true)+
   check('Colocar apoyos empotrados en base (Nivel 1)','addSupports',true)+
   check('Mostrar estimación preliminar por barra','showAna',true),
   v=>{
    const created=[]
    if(!v.mode.startsWith('Solo calcular')){
     transact(()=>{
      if(v.mode.includes('rejillas')){
       const vert=grids.filter(g=>Math.abs(g.a[0]-g.b[0])<.1),horz=grids.filter(g=>Math.abs(g.a[1]-g.b[1])<.1)
       for(const g1 of vert)for(const g2 of horz){
        const pt=[g1.a[0],g2.a[1]]
        created.push(add(d,make('member',0,{a:pt,b:[pt[0]+.01,pt[1]],off:0,h:d.levels[1]?.y||3.3,w:.06,mat:'Azul',type:'Miembro vertical en rejilla',vertical:true})).id)
        if(v.addSupports)created.push(add(d,make('boundary',0,{a:pt,off:0,w:.38,h:.26,mat:'Rojo',type:'Empotramiento (Fijo)'})).id)
       }
      }else{
       for(const c of physCols){
        created.push(add(d,make('member',c.l,{a:c.a.slice(),b:[c.a[0]+.005,c.a[1]],off:c.off,h:c.h,w:.06,mat:'Azul',type:'Miembro analítico · Pilar',vertical:true,sourceId:c.id})).id)
        if(v.addSupports&&c.l===0)created.push(add(d,make('boundary',0,{a:c.a.slice(),off:c.off,w:.38,h:.26,mat:'Rojo',type:'Empotramiento (Fijo)',sourceId:c.id})).id)
       }
       for(const b of physBeams){
        created.push(add(d,make('member',b.l,{a:b.a.slice(),b:b.b.slice(),off:b.off+b.h/2,h:.06,w:.06,mat:'Azul',type:'Miembro analítico · Viga',sourceId:b.id})).id)
       }
       for(const f of physFloors.slice(0,20)){
        const coreT=v.useCore&&f.layers?f.layers.find(l=>l.fn==='Estructura')?.t||f.h:f.h
        created.push(add(d,make('anaPanel',f.l,{a:f.a.slice(),b:f.b.slice(),off:f.off+f.h/2,h:.04,w:0,mat:'Azul',type:`Panel analítico (núcleo ${Math.round(coreT*1000)} mm)`,coreThickness:coreT,sourceId:f.id})).id)
       }
      }
      if(v.showAna)S.showAnalytical=true
     })
    }
    const fem=runStructuralFEM(d,v.combo||'ELU')
    if(v.showAna){S.frameDiagram=null;S.femHeatmap=fem.results;refresh()}
    const rows=fem.rows.slice(0,30).map(r=>`<tr><td>${r.id}</td><td>${esc(r.type)}</td><td>${esc(r.section)}</td><td>${num(r.L,2)} m</td><td>${num(r.moment,1)} kN·m</td><td>${num(r.shear,1)} kN</td><td>${num(r.deflMm,2)} mm</td><td><span style="display:inline-block;padding:1px 6px;border-radius:3px;background:${r.color};color:#fff;font-weight:700">${r.utilPct}%</span></td><td>${esc(r.supportMode)}</td></tr>`).join('')
    setTimeout(()=>{
     dialog('Estimación por barra · Hipótesis simplificadas',
      `<div class="band">Fórmulas aisladas con cargas y apoyos supuestos · ${esc(fem.combo)} · ${fem.loadCount} cargas · ${fem.supportCount} apoyos</div>
      <p>Para un cálculo global con apoyos y acciones explícitas, usa «Pórtico 3D».</p><p>Elementos analíticos creados: <b>${created.length}</b> · Miembros resueltos: <b>${fem.rows.length}</b> · Mapa de calor 3D: <b>${S.femHeatmap?'ACTIVO':'Desactivado'}</b></p>
      <div class="list"><table><thead><tr><th>ID</th><th>Elemento</th><th>Sección</th><th>Luz</th><th>M máx</th><th>V máx</th><th>Flecha</th><th>Aprov. η</th><th>Apoyo</th></tr></thead><tbody>${rows||'<tr><td colspan="9">Añade vigas, pilares o forjados para evaluar esfuerzos FEA.</td></tr>'}</tbody></table></div>`,
      ()=>{S.frameDiagram=null;S.femHeatmap=fem.results;switchView('three');refresh();toast('Estimación preliminar por barra.')},'Mostrar estimación 3D',860)
    },40)
   },'Generar y estimar',580)
  modal.querySelector('#openFrame').onclick=()=>frameDialog(d,S,selected,ctx)
  return true
 }

 // 2. Spaces & HVAC System-Zones (Revit 2027)
 if(k==='zoneName'){
  const rooms=d.items.filter(e=>e.k==='room'&&e.type!=='Espacio'&&e.type!=='Área')
  const spaces=d.items.filter(e=>e.k==='room'&&e.type==='Espacio')
  return dialog('Asignación de nombres de espacios (Space Naming)',
   `<p>Habitaciones arquitectónicas: <b>${rooms.length}</b> · Espacios MEP: <b>${spaces.length}</b></p>`+
   check('Copiar nombres de habitaciones a espacios coincidentes','names',true)+
   check('Crear espacios MEP automáticamente donde no existan','createMissing',true),
   v=>{
    let updated=0,created=0
    transact(()=>{
     for(const r of rooms){
      const cx=(r.a[0]+r.b[0])/2,cz=(r.a[1]+r.b[1])/2
      const sp=spaces.find(s=>s.l===r.l&&cx>=Math.min(s.a[0],s.b[0])&&cx<=Math.max(s.a[0],s.b[0])&&cz>=Math.min(s.a[1],s.b[1])&&cz<=Math.max(s.a[1],s.b[1]))
      if(sp){if(v.names){sp.label=r.label;sp.mark=r.mark||sp.mark;updated++}}
      else if(v.createMissing){add(d,make('room',r.l,{a:r.a.slice(),b:r.b.slice(),h:r.h,type:'Espacio',label:r.label,mark:r.mark||'SP-'+(created+1)}));created++}
     }
    })
    toast(`Asignación de nombres: ${updated} actualizados, ${created} espacios creados.`)
   },'Ejecutar',480)
 }
 if(k==='zone'){
  const rooms=d.items.filter(e=>e.k==='room')
  const zones=d.hvacZones||[]
  return dialog('Zonas de sistema HVAC (System-Zones · Revit 2027)',
   `<div class="band">Zonas existentes (${zones.length})</div>
   <div class="list" style="max-height:110px">${zones.map(z=>`<p style="margin:4px 6px"><b>${esc(z.name)}</b> · ${esc(z.system)} · Calef. ${z.heatC}°C / Refrig. ${z.coolC}°C · ${z.spaceIds.length} espacios</p>`).join('')||'<p style="padding:6px">Sin zonas HVAC definidas.</p>'}</div>
   <div class="band">Nueva zona de sistema</div>`+
   input('Nombre de zona','name','Zona HVAC '+(zones.length+1))+
   input('Sistema de climatización','system','VRF con recuperación de calor',['VRF con recuperación de calor','Climatizadora UTA todo aire','Fancoils a 4 tubos','Suelo radiante + ventilación'])+
   input('Consigna calefacción (°C)','heatC',21)+
   input('Consigna refrigeración (°C)','coolC',24)+
   `<div class="list" style="max-height:120px">${rooms.map(r=>check(`${r.label||'Habitación'} (${d.levels[r.l].name} · ${num(areaOf(r))} m²)`,'r_'+r.id,true)).join('')}</div>`,
   v=>{
    const name=v.name.trim()
    if(!name)throw Error('Indique el nombre de la zona.')
    const spaceIds=rooms.filter(r=>v['r_'+r.id]).map(r=>r.id)
    transact(()=>{
     d.hvacZones??=[]
     d.hvacZones.push({id:++d.seq,name,system:v.system,heatC:+v.heatC||21,coolC:+v.coolC||24,spaceIds})
    })
    toast(`Zona HVAC «${name}» creada con ${spaceIds.length} espacios.`)
   },'Crear zona',560)
 }

 // 3. MEP Sanitary, P&ID Modeler, Create Riser (Revit 2027), Duct & Pipe Pressure Loss Reports
 if(k==='sanitary'){
  const fixtures=['Inodoro suspendido','Lavabo cerámico','Plato de ducha 90×90','Bañera 170×75','Sumidero sifónico','Fregadero cocina']
  return dialog('Instalación sanitaria',
   input('Aparato sanitario','type',fixtures[0],fixtures)+
   input('Sistema','sys','Saneamiento',systemNames.Fontanería)+
   input('Pendiente descarga (%)','slope','2,0')+
   input('Caudal descarga (l/s)','load','1,5'),
   v=>begin('sanitary',{type:v.type,system:v.sys,load:Number(String(v.load).replace(',','.'))||1.5,slope:v.slope,mat:'Blanco'}),'Colocar aparato',470)
 }
 if(k==='riser'){
  const kind=cur&&['duct','pipe','tray','conduit'].includes(cur.k)?cur.k:'duct'
  const lvls=d.levels.map(l=>l.name)
  return dialog('Crear montante vertical (Create Riser · Revit 2027)',
   '<div class="band">Conexión vertical automática entre niveles</div>'+
   input('Disciplina / Servicio','service',kind==='pipe'?'Tubería':kind==='tray'?'Bandeja de cables':kind==='conduit'?'Tubo eléctrico':'Conducto',['Conducto','Tubería','Bandeja de cables','Tubo eléctrico'])+
   input('Nivel inferior','from',lvls[S.level]||lvls[0],lvls)+
   input('Nivel superior','to',lvls[Math.min(lvls.length-1,S.level+1)]||lvls[0],lvls)+
   input('Diámetro / Anchura (mm)','w',kind==='pipe'?110:300),
   v=>{
    const l0=d.levels.findIndex(l=>l.name===v.from),l1=d.levels.findIndex(l=>l.name===v.to)
    const h=Math.max(.5,Math.abs((d.levels[l1]?.y??3.3)-(d.levels[l0]?.y??0))||3.3)
    const w=Math.max(.03,(Number(v.w)||200)/1000)
    const mat=v.service==='Tubería'?'Cobre':v.service==='Conducto'?'Azul':'Aluminio'
    const sys=v.service==='Tubería'?'Agua fría':v.service==='Conducto'?'Aire de impulsión':'Fuerza'
    if(cur){
     const pos=cur.b?cur.b.slice():cur.a.slice()
     return transact(()=>{
      const e=add(d,make('riser',Math.min(l0,l1),{a:pos,off:0,w,h,mat,system:sys,type:`Montante ${v.service} ${Math.round(w*1000)} mm`}))
      S.ids=[e.id]
     })
    }
    begin('riser',{w,h,off:0,mat,system:sys,type:`Montante ${v.service} ${Math.round(w*1000)} mm`})
   },cur?'Crear montante en extremo':'Colocar montante',500)
 }
 if(k==='pid'){
  const nets=connections(d).nets
  const eq=d.items.filter(e=>['machine','panel','air','pipeaccessory','ductaccessory','plumbing','sanitary','sprinkler'].includes(e.k))
  const svgNodes=eq.slice(0,18).map((e,i)=>{
   const col=i%6,row=Math.floor(i/6),x=60+col*115,y=55+row*80
   const sym=e.k==='machine'?'UTA':e.k==='pipeaccessory'?'VÁLV':e.k==='air'?'DIF':e.k==='sprinkler'?'ROC':e.k==='panel'?'CUAD':'EQ'
   return `<g transform="translate(${x} ${y})"><rect x="-42" y="-20" width="84" height="40" rx="4" fill="#eef6fc" stroke="#1d6ac7" stroke-width="1.3"/><text y="-2" text-anchor="middle" font-size="10" font-weight="700" fill="#123">${sym}-${e.id}</text><text y="12" text-anchor="middle" font-size="8.5" fill="#456">${esc(e.system||e.type.slice(0,12))}</text></g>`
  }).join('')
  dialog('Modelador de P&ID (Esquema de procesos e instrumentación)',
   `<div class="band">Sincronización P&ID ↔ Modelo 3D MEP · ${nets.length} redes · ${eq.length} equipos/accesorios</div>
   <div style="border:1px solid var(--border);background:white;overflow:auto;max-height:290px"><svg width="740" height="${Math.max(160,Math.ceil(Math.max(1,eq.length)/6)*85+40)}" viewBox="0 0 740 ${Math.max(160,Math.ceil(Math.max(1,eq.length)/6)*85+40)}"><path d="M20 55H710M20 135H710M20 215H710" stroke="#90b4d2" stroke-dasharray="6 4"/>${svgNodes||'<text x="370" y="80" text-anchor="middle" fill="#666">Sin equipos MEP en el proyecto. Coloca conductos, tuberías o equipos.</text>'}</svg></div>
   <p>Cada bloque corresponde a un elemento real de la base de datos BIM. Pulsa «Verificar mapeo» para seleccionar todos los equipos MEP en 3D.</p>`,
   eq.length?()=>{switchView('mep');choose(eq.map(e=>e.id))}:null,'Seleccionar equipos en 3D',790)
  return true
 }
 if(k==='ductReport'||k==='pipeReport'){
  const isDuct=k==='ductReport'
  const items=d.items.filter(e=>isDuct?['duct','flex','fitduct','ductaccessory'].includes(e.k):['pipe','flexPipe','fitting','pipeaccessory'].includes(e.k))
  const mepMap=propagateMEP(d)
  const mCfg=d.mepSettings||{}
  const wTemp=Number(mCfg.waterTemp)||20
  const rho=isDuct?(Number(mCfg.airDensity)||1.2):Math.max(958,1000-0.0045*Math.pow(wTemp-4,2))
  const mu=isDuct?1.81e-5:Math.max(.0003,1.002e-3*(20/Math.max(5,wTemp))),rough=isDuct?.00015:.000015
  let totalDp=0,totalLen=0
  const rows=items.map(e=>{
   const L=e.b?len(e):.4,Dh=isDuct?(2*e.w*e.h)/(e.w+e.h):e.w
   const area=isDuct?e.w*e.h:Math.PI*Dh*Dh/4
   const prop=mepMap.get(e.id)
   const q=(prop?.flow||Number(e.load)||(isDuct?180:1.2))/1000
   const vel=area>0?q/area:0
   const Re=Math.max(1,rho*vel*Dh/mu)
   const f=Re<2300?64/Re:0.25/Math.pow(Math.log10(rough/(3.7*Dh)+5.74/Math.pow(Re,.9)),2)
   const dp=f*(L/Math.max(.01,Dh))*(rho*vel*vel/2)+(e.b?0:0.35*rho*vel*vel/2)
   totalDp+=dp;totalLen+=L
   return [e.id,e.type,network(e)||'—',num(L,2),Math.round(Dh*1000),num(q*1000,1),num(vel,2),num(dp,1)]
  })
  const crit=computeMEPCriticalPath(d,isDuct?'Climatización':'Fontanería')
  const head=['ID','Elemento','Sistema','Long. (m)','Ø eq. (mm)','Caudal (l/s)','Vel. (m/s)','ΔP (Pa)']
  dialog(isDuct?'Informe de pérdida de presión en conductos (ASHRAE)':'Informe de pérdida de presión en tuberías (ASHRAE)',
   `<div class="band">Darcy-Weisbach + Pérdidas locales ζ ASHRAE · ${items.length} tramos · Long. ${num(totalLen,2)} m · ΔP acumulada ${num(totalDp,1)} Pa</div>
   <div style="background:#e7f5ff;border:1px solid #339af0;border-radius:4px;padding:6px 8px;margin-bottom:6px;font-size:11.5px;display:flex;justify-content:space-between;align-items:center">
    <span><b>Ruta crítica (${crit.criticalPathIds.length} tramos):</b> ΔP crítica = <b>${num(crit.criticalDpPa,1)} Pa</b> · Caudal = ${num(crit.totalFlowLs,1)} l/s · Potencia ${isDuct?'ventilador':'bomba'} = <b>${num(crit.pumpFanPowerW,1)} W</b></span>
    ${crit.criticalPathIds.length?'<button type="button" id="selCritPath" class="standard">Resaltar ruta crítica</button>':''}
   </div>
   <div class="list"><table><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>
   ${rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="8">No hay tramos MEP en el proyecto.</td></tr>'}
   </tbody></table></div>`,
   ()=>{
    saveBlob('\ufeff'+[head,...rows].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n'),(isDuct?'perdida-conductos':'perdida-tuberias')+'.csv','text/csv')
    toast('Informe CSV exportado.')
   },'Exportar informe CSV',840)
  const bCrit=document.querySelector('#modal #selCritPath')
  if(bCrit)bCrit.onclick=()=>{document.querySelector('#modal').close();choose(crit.criticalPathIds);toast('Ruta crítica MEP seleccionada ('+crit.criticalPathIds.length+' elementos).')}
  return true
 }

 // 4. Energy Simulation, Daylight Potential (2027.4) & Embodied Carbon (2027)
 if(k==='simulation'){
  const cfg=d.energy||{use:'Residencial',hours:10,power:8}
  const rooms=d.items.filter(e=>e.k==='room')
  const floorArea=rooms.reduce((s,r)=>s+areaOf(r),0)||d.items.filter(e=>e.k==='floor').reduce((s,f)=>s+areaOf(f),0)||120
  const walls=d.items.filter(e=>e.k==='wall'),windows=d.items.filter(e=>e.k==='window'||e.k==='glass')
  const wallArea=walls.reduce((s,w)=>s+len(w)*w.h,0)||1
  const winArea=windows.reduce((s,w)=>s+(w.b?len(w)*w.h:w.w*w.h),0)
  const wwr=Math.min(95,Math.round(winArea/wallArea*100))
  const lambdaOf=m=>d.materialMeta?.[m]?.lambda??({'Aislamiento':.035,'Hormigón':1.65,'Ladrillo':.68,'Roble':.16,'Cedro':.12,'Enlucido blanco':.4,'Mortero':1.1,'Piedra':1.4,'Vidrio':.96,'Acero':50})[m]??.8
  let uSum=0,uCnt=0
  for(const w of walls){
   const rWall=0.17+(w.layers?w.layers.reduce((s,l)=>s+(l.t>0?l.t/lambdaOf(l.mat):0),0):(w.w||.25)/lambdaOf(w.mat))
   uSum+=1/rWall;uCnt++
  }
  const uWall=uCnt?uSum/uCnt:0.95
  const heatKwh=Math.round(floorArea*(28+uWall*42)*(1+wwr/220))
  const coolKwh=Math.round(floorArea*(18+wwr*0.55))
  const lightKwh=Math.round(floorArea*(Number(cfg.power)||8)*(Number(cfg.hours)||10)*365/1000)
  const totalKwh=heatKwh+coolKwh+lightKwh
  const eui=totalKwh/Math.max(1,floorArea)
  // Embodied Carbon (Revit 2027 Carbon Parameters on Materials)
  const carbonByMat=new Map()
  let totalCarbon=0
  for(const e of d.items){
   if(!e.b&&!['column','footing','compound'].includes(e.k))continue
   const vol=layered(e.k)?netArea(d,e)*(e.k==='wall'?e.w:e.h):e.b?len(e)*(e.w||.2)*(e.h||.2):(e.w||.3)*(e.w||.3)*(e.h||3)
   const factor=d.materialMeta?.[e.mat]?.carbon??embodiedCarbonFactors[e.mat]??220
   const kg=vol*factor
   totalCarbon+=kg
   carbonByMat.set(e.mat,(carbonByMat.get(e.mat)||0)+kg)
  }
  const daylightScore=Math.min(100,Math.round(35+wwr*1.15))
  const months=['E','F','M','A','M','J','J','A','S','O','N','D']
  const profile=[1.45,1.25,1.0,0.75,0.65,0.95,1.35,1.4,0.9,0.75,1.1,1.4]
  const bars=profile.map((m,i)=>{
   const h=Math.round(m*54),x=16+i*32
   return `<rect x="${x}" y="${86-h}" width="20" height="${h}" fill="${i>=5&&i<=8?'#f08c00':'#1d6ac7'}"/><text x="${x+10}" y="100" font-size="9" text-anchor="middle" fill="#444">${months[i]}</text>`
  }).join('')
  dialog('Simulación energética, Luz natural y Carbono embebido (Revit 2027)',
   `<div class="band">Resumen anual · Uso: ${esc(cfg.use)} · Superficie acondicionada: ${num(floorArea,1)} m²</div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:8px 0">
    <div style="border:1px solid var(--border);padding:8px;background:var(--field)">
     <b>Demanda energética (EUI: ${num(eui,1)} kWh/m²·año)</b>
     <p style="margin:4px 0">Calefacción: <b>${heatKwh} kWh/año</b> · Refrigeración: <b>${coolKwh} kWh/año</b> · Iluminación: <b>${lightKwh} kWh/año</b></p>
     <p style="margin:4px 0">Acristalamiento (WWR): <b>${wwr}%</b> · U muro: <b>${num(uWall,2)} W/m²K</b></p>
     <p style="margin:4px 0">Potencial luz natural (Forma 2027.4): <b>${daylightScore}/100</b></p>
     <svg width="404" height="106" viewBox="0 0 404 106" style="width:100%">${bars}</svg>
    </div>
    <div style="border:1px solid var(--border);padding:8px;background:var(--field)">
     <b>Carbono embebido A1–A3 (Revit 2027)</b>
     <p style="margin:4px 0">Total proyecto: <b>${num(totalCarbon/1000,2)} tCO₂e</b> (${num(totalCarbon/Math.max(1,floorArea),1)} kgCO₂e/m²)</p>
     <div class="list" style="max-height:130px"><table><thead><tr><th>Material</th><th>kgCO₂e</th></tr></thead><tbody>
     ${[...carbonByMat.entries()].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,10).map(([m,v])=>`<tr><td>${esc(m)}</td><td style="text-align:right">${num(v,1)}</td></tr>`).join('')}
     </tbody></table></div>
    </div>
   </div>`,
   ()=>{
    const gbxml=buildGbXML(d,floorArea,totalKwh,totalCarbon)
    saveBlob(gbxml,d.name+'.xml','application/xml')
    toast('Modelo energético gbXML exportado.')
   },'Exportar gbXML',860)
  return true
 }

 // 5. Obstacle-Aware A* Path of Travel
 if(k==='pathTravel'){
  if(!isPlan())switchView('p'+S.level)
  begin('pathTravel')
  status('Camino del recorrido: indique punto de origen y punto de destino (evita muros y pasa por puertas).')
  return true
 }
 return false
}

export function buildGbXML(d,floorArea,totalKwh,totalCarbon){
 const rooms=d.items.filter(e=>e.k==='room')
 return `<?xml version="1.0" encoding="UTF-8"?>\n<gbXML xmlns="http://www.gbxml.org/schema" temperatureUnit="C" lengthUnit="Meters" areaUnit="SquareMeters" volumeUnit="CubicMeters" version="7.03">\n  <Campus id="campus-1">\n    <Location><Name>${esc(d.location?.city||'Madrid, España')}</Name><Latitude>${d.location?.lat??40.4168}</Latitude><Longitude>${d.location?.lon??-3.7038}</Longitude></Location>\n    <Building id="bldg-1" buildingType="${esc(d.energy?.use||'Residential')}"><Name>${esc(d.name)}</Name><Area>${floorArea.toFixed(2)}</Area>\n${rooms.map(r=>`      <Space id="sp-${r.id}" area="${areaOf(r).toFixed(2)}" volume="${(areaOf(r)*r.h).toFixed(2)}"><Name>${esc(r.label||r.type)}</Name></Space>`).join('\n')}\n    </Building>\n  </Campus>\n  <DocumentHistory><ProgramInfo id="gabi"><CompanyName>GABI</CompanyName><ProductName>GABI 2027</ProductName><Version>2027.4</Version></ProgramInfo></DocumentHistory>\n  <!-- EUI_kWh=${totalKwh} EmbodiedCarbon_kgCO2e=${Math.round(totalCarbon)} -->\n</gbXML>\n`
}

// 2D Grid A* Pathfinding avoiding walls while opening gaps at doors!
export function computePathOfTravel(d,level,start,goal){
 const step=0.4
 const minX=Math.min(start[0],goal[0])-6,maxX=Math.max(start[0],goal[0])+6
 const minZ=Math.min(start[1],goal[1])-6,maxZ=Math.max(start[1],goal[1])+6
 const cols=Math.min(90,Math.max(12,Math.ceil((maxX-minX)/step)))
 const rows=Math.min(90,Math.max(12,Math.ceil((maxZ-minZ)/step)))
 const toCell=p=>[Math.max(0,Math.min(cols-1,Math.round((p[0]-minX)/step))),Math.max(0,Math.min(rows-1,Math.round((p[1]-minZ)/step)))]
 const toWorld=(c,r)=>[minX+c*step,minZ+r*step]
 const blocked=new Uint8Array(cols*rows)
 const walls=d.items.filter(e=>['wall','glass'].includes(e.k)&&e.l===level&&e.b)
 const doors=d.items.filter(e=>['door','opening'].includes(e.k)&&e.l===level)
 for(const w of walls){
  const L=len(w),n=Math.ceil(L/(step*.45))
  for(let i=0;i<=n;i++){
   const t=L*i/Math.max(1,n)
   if(doors.some(o=>o.host===w.id&&Math.abs(o.t-t)<=o.w*.65+.25))continue
   const pt=along(w,t),[c,r]=toCell(pt)
   blocked[r*cols+c]=1
  }
 }
 const [sc,sr]=toCell(start),[gc,gr]=toCell(goal)
 blocked[sr*cols+sc]=0;blocked[gr*cols+gc]=0
 const key=(c,r)=>r*cols+c,gScore=new Float32Array(cols*rows).fill(Infinity),came=new Int32Array(cols*rows).fill(-1),closed=new Uint8Array(cols*rows)
 gScore[key(sc,sr)]=0
 const open=[key(sc,sr)]
 const dirs=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[-1,1,1.414],[1,-1,1.414],[-1,-1,1.414]]
 while(open.length){
  let bi=0,bf=Infinity
  for(let i=0;i<open.length;i++){
   const idx=open[i],c=idx%cols,r=(idx-c)/cols,f=gScore[idx]+Math.hypot(c-gc,r-gr)
   if(f<bf){bf=f;bi=i}
  }
  const cur=open.splice(bi,1)[0]
  if(cur===key(gc,gr))break
  closed[cur]=1
  const cc=cur%cols,cr=(cur-cc)/cols
  for(const [dc,dr,cost] of dirs){
   const nc=cc+dc,nr=cr+dr
   if(nc<0||nc>=cols||nr<0||nr>=rows)continue
   const ni=key(nc,nr)
   if(closed[ni]||blocked[ni])continue
   const ng=gScore[cur]+cost
   if(ng<gScore[ni]){
    gScore[ni]=ng;came[ni]=cur
    if(!open.includes(ni))open.push(ni)
   }
  }
 }
 const pts=[]
 let curr=key(gc,gr)
 if(came[curr]!==-1){
  while(curr!==-1){pts.push(toWorld(curr%cols,Math.floor(curr/cols)));curr=came[curr]}
  pts.reverse();pts[0]=start.slice();pts[pts.length-1]=goal.slice()
 }else{pts.push(start.slice(),goal.slice())}
 let total=0
 for(let i=1;i<pts.length;i++)total+=dist(pts[i-1],pts[i])
 return {pts,distance:total,seconds:total/1.2}
}

export function analyticalGeometry3D(e,{box,rod,line,h,w,L,x,z}){
 const k=e.k
 if(k==='member'){
  if(e.vertical){
   rod([0,0,0],[0,h,0],.032,'#1971c2')
   box(0,0,0,.11,.11,.11,'#22c55e');box(0,h,0,.11,.11,.11,'#22c55e')
  }else{
   rod([-x,0,0],[x,0,0],.032,'#1971c2')
   box(-x,0,0,.11,.11,.11,'#22c55e');box(x,0,0,.11,.11,.11,'#22c55e')
  }
 }else if(k==='anaPanel'){
  box(0,h/2,0,L,h,w,e.cladding?'#f59f00':'#339af0',true,null,true)
  for(const sx of [-x,x])for(const sz of [-z,z])box(sx,h/2,sz,.1,.1,.1,'#22c55e')
 }else if(k==='anaLink'){
  rod([-x,0,0],[x,0,0],.025,'#e03131')
  box(-x,0,0,.09,.09,.09,'#ef4444');box(x,0,0,.09,.09,.09,'#ef4444')
 }else if(k==='boundary'){
  box(0,-h/2,0,w,h*.35,w,'#e03131')
  rod([-w/2,-h,0],[0,0,0],.024,'#e03131');rod([w/2,-h,0],[0,0,0],.024,'#e03131')
  rod([0,-h,-w/2],[0,0,0],.024,'#e03131');rod([0,-h,w/2],[0,0,0],.024,'#e03131')
 }else if(k==='loads'){
  const point=e.frameMode==='point'||/puntual/i.test(e.type),rise=e.frameRise||0,run=e.frameRun??L
  const n=point?0:Math.max(2,Math.min(32,Math.ceil(Math.hypot(run,rise)/.65)))
  const v=[e.fx||0,e.fy||0,e.fz??-1],end=e.endVector||v
  const scale=h/Math.max(.0001,Math.hypot(...v),Math.hypot(...end)),r=angle(e)
  let prev
  for(let i=0;i<=n;i++){
   const t=n?i/n:0,[fx,fy,fz]=v.map((q,j)=>(q+t*(end[j]-q))*scale)
   const tip=[e.frameTarget?-x+run*t:point?0:-x+run*t,rise*t,0]
   const vec=[fx*Math.cos(r)-fy*Math.sin(r),fz,-fx*Math.sin(r)-fy*Math.cos(r)]
   const tail=tip.map((c,j)=>c-vec[j]),mag=Math.hypot(...vec)
   if(prev&&Math.hypot(...tail.map((c,j)=>c-prev[j]))>.001)rod(prev,tail,.015,'#c63030')
   prev=tail
   if(mag<.001)continue
   rod(tip,tail,.013,'#d02828')
   const dir=vec.map(c=>c/mag),normal=Math.abs(dir[1])<.9?[dir[2],0,-dir[0]]:[dir[1],-dir[0],0]
   const size=Math.min(.14,mag*.45)
   for(let sign of [-1,1])rod(tip,tip.map((c,j)=>c+size*(-dir[j]+sign*.32*normal[j]/Math.hypot(...normal))),.015,'#d02828')
  }
 }else if(k==='pathTravel'){
  const pts=e.pathPts||[e.a,e.b]
  const cx=(e.a[0]+e.b[0])/2,cz=(e.a[1]+e.b[1])/2,r=-angle(e),cos=Math.cos(r),sin=Math.sin(r)
  const localPt=p=>{const dx=p[0]-cx,dz=p[1]-cz;return [dx*cos-dz*sin,.12,dx*sin+dz*cos]}
  for(let i=1;i<pts.length;i++)rod(localPt(pts[i-1]),localPt(pts[i]),.045,'#2f9e44')
 }else if(k==='riser'){
  const rCol=e.mat==='Cobre'?'#c25d3d':e.mat==='Aluminio'?'#96a0a8':e.mat==='Rojo'?'#cc382d':'#398ad2'
  rod([0,0,0],[0,h,0],w/2,rCol)
  box(0,.05,0,w*1.25,.08,w*1.25,'#495057');box(0,h-.05,0,w*1.25,.08,w*1.25,'#495057')
 }else if(k==='sanitary'){
  box(0,h*.28,0,w*.68,h*.56,w*1.15,'#f8f9fa')
  box(0,h*.72,-w*.35,w*.78,h*.55,w*.38,'#ffffff')
  box(0,h*.57,w*.12,w*.62,.05,w*.75,'#e9ecef')
 }
}
