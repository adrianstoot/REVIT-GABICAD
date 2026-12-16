// Concrete Detailing (Revit 2027 Path/Morphed Rebar, Fabric Area/Sheet, Propagate) & Precast Detailing (Split, Mounting, Shop Drawings, CAM PXML/Unitechnik).
import {add,get,len,angle,along,dist,make,height} from './model.js'
import {esc,num} from './plan.js'
import {acceptsBars,barDefaults,reinforcement} from './reinforcement.js'
import {newLayout,port,sheetKeys,titleOf} from './sheet-data.js'

export const defaultPrecast={
 maxLen:4.2,maxWeight:7500,jointGap:20,density:2500,
 lifterType:'Anclaje esférico 2,5t',bushingDia:24,
 rebarDia:12,rebarStep:150,cover:30,
 cfsWireDia:8,cfsPitchX:150,cfsPitchY:150,cfsMaxW:2.4,cfsMaxL:6.0,cfsLap:300
}

export function precastCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,begin,status,choose,saveBlob,switchView}){
 const cfg={...defaultPrecast,...d.precastConfig}
 const cur=selected[0]
 if(k==='rebarPath'){
  return dialog('Armadura por camino 3D (Revit 2027)',
   '<div class="band">Distribución de barras a lo largo de un camino</div>'+
   input('Diámetro de barra (mm)','dia',12)+
   input('Longitud de barra transversal (m)','barLen',1.2)+
   input('Separación a lo largo del camino (mm)','step',200)+
   input('Capa / Cara','face','Superior',['Superior','Inferior','Ambas'])+
   input('Forma de barra','shape','Forma 00 (Recta)',['Forma 00 (Recta)','Forma 11 (En L)','Forma 21 (En U)','Estribo cerrado']),
   v=>{
    const dia=Number(v.dia)||12,barLen=Number(String(v.barLen).replace(',','.'))||1.2,step=Number(v.step)||200
    if(!(dia>=6&&dia<=40&&barLen>.1&&step>=40))throw Error('Revise diámetro, longitud y separación.')
    const spec={dia,barLen,step,face:v.face,shape:v.shape}
    const type=`Armadura camino Ø${dia} @ ${step} mm (${v.shape})`
    if(cur&&cur.b&&acceptsBars(cur)){
     return transact(()=>{
      const e=add(d,make('rebarPath',cur.l,{a:cur.a.slice(),b:cur.b.slice(),off:cur.off+.05,w:dia/1000,h:cur.k==='wall'?cur.h:.12,mat:'Acero',type,rebarSpec:spec,targetId:cur.id}))
      S.ids=[e.id];S.style='Rayos X'
     })
    }
    begin('rebarPath',{type,w:dia/1000,h:.15,mat:'Acero',rebarSpec:spec})
   },cur?.b&&acceptsBars(cur)?'Crear en elemento':'Trazar camino',500)
 }
 if(k==='rebarMorph'){
  return dialog('Armadura adaptada / Longitudinal sobre transversal (Revit 2027)',
   '<div class="band">Barras longitudinales guiadas por armadura transversal</div>'+
   input('Diámetro longitudinal (mm)','dia',16)+
   input('N.º de barras longitudinales','count',6)+
   input('Diámetro estribos transversales (mm)','stirrupDia',10)+
   input('Paso de estribos (mm)','stirrupStep',180)+
   input('Empalme / Solape (Revit 2027.2)','splice','Solape 40Ø',['Sin empalme','Solape 40Ø','Manguito roscado','Alternado 50%']),
   v=>{
    const dia=Number(v.dia)||16,count=Math.max(2,Math.min(32,Math.round(Number(v.count)||6)))
    const stirrupDia=Number(v.stirrupDia)||10,stirrupStep=Number(v.stirrupStep)||180
    const spec={dia,count,stirrupDia,stirrupStep,splice:v.splice}
    const type=`Armadura adaptada ${count}Ø${dia} + estribos Ø${stirrupDia}@${stirrupStep}`
    if(cur&&cur.b&&acceptsBars(cur)){
     return transact(()=>{
      const e=add(d,make('rebarMorph',cur.l,{a:cur.a.slice(),b:cur.b.slice(),off:cur.off+.04,w:Math.max(.18,cur.w-.06),h:Math.max(.18,cur.h-.06),mat:'Acero',type,rebarSpec:spec,targetId:cur.id}))
      S.ids=[e.id];S.style='Rayos X'
     })
    }
    begin('rebarMorph',{type,w:.24,h:.36,mat:'Acero',rebarSpec:spec})
   },cur?.b&&acceptsBars(cur)?'Aplicar en anfitrión':'Trazar trayectoria',520)
 }
 if(k==='mesh'||k==='meshSheet'||k==='preSheet'){
  const single=k==='meshSheet'||k==='preSheet'
  const title=k==='preSheet'?'Lámina de mallazo personalizada (Prefabricado)':single?'Lámina de mallazo electrosoldado':'Área de mallazo estructural'
  return dialog(title,
   '<div class="band">Malla electrosoldada</div>'+
   input('Tipo de mallazo','meshType','ME 15×15 Ø8-8 B500T',['ME 15×15 Ø6-6 B500T','ME 15×15 Ø8-8 B500T','ME 15×15 Ø10-10 B500T','ME 20×20 Ø8-8 B500T','Personalizado CFS'])+
   input('Diámetro alambre (mm)','dia',cfg.cfsWireDia)+
   input('Paso longitudinal (mm)','px',cfg.cfsPitchX)+
   input('Paso transversal (mm)','py',cfg.cfsPitchY)+
   input('Solape entre láminas (mm)','lap',cfg.cfsLap)+
   check('Recortar automáticamente huecos/ventanas','cutHoles',true),
   v=>{
    const spec={meshType:v.meshType,dia:Number(v.dia)||8,px:Number(v.px)||150,py:Number(v.py)||150,lap:Number(v.lap)||300,cutHoles:!!v.cutHoles,custom:k==='preSheet'}
    const kind=single?'meshSheet':'mesh'
    if(cur&&cur.b&&['floor','wall','roof'].includes(cur.k)){
     return transact(()=>{
      const b=cur.k==='wall'?along(cur,len(cur),cur.w):cur.b.slice()
      const e=add(d,make(kind,cur.l,{a:cur.a.slice(),b,off:cur.off+cur.h-.04,w:0,h:.02,mat:'Acero',type:v.meshType,meshSpec:spec,targetId:cur.id}))
      S.ids=[e.id];S.style='Rayos X'
     })
    }
    begin(kind,{type:v.meshType,h:.02,off:.04,mat:'Acero',meshSpec:spec})
   },cur?.b&&['floor','wall','roof'].includes(cur.k)?'Colocar en anfitrión':'Dibujar contorno',500)
 }
 if(k==='propagate'){
  const src=selected.find(e=>e.bars)||d.items.find(e=>e.bars)
  if(!src){toast('Seleccione o cree primero un elemento de hormigón con armadura para propagarla.');return true}
  const targets=d.items.filter(e=>e.id!==src.id&&e.k===src.k&&acceptsBars(e)&&!e.pin)
  return dialog('Propagar armadura',
   `<div class="band">Origen: ${esc(src.type)} · ID ${src.id}</div>
   <p>Anfitriones compatibles de hormigón en el proyecto: <b>${targets.length}</b></p>`+
   check('Sobrescribir armadura existente en destinos','overwrite',true)+
   check('Solo anfitriones del mismo tipo','sameType',false),
   v=>{
    const list=targets.filter(e=>(!e.bars||v.overwrite)&&(!v.sameType||e.type===src.type))
    if(!list.length)throw Error('No hay elementos compatibles de hormigón para propagar la armadura.')
    let ok=0
    transact(()=>{
     for(const t of list){
      try{reinforcement(d,t,src.bars);t.bars=structuredClone(src.bars);t.cover=src.cover??src.bars.cover;ok++}catch{}
     }
    })
    toast(`Armadura propagada a ${ok} elemento(s).`)
   },'Propagar',480)
 }
 if(k==='preConfig'||k==='preCFS'){
  if(k==='preCFS'){
   return dialog('Configuración de lámina de mallazo personalizada (CFS)',
    '<div class="band">Reglas geométricas CFS</div>'+
    input('Diámetro de alambre por defecto (mm)','cfsWireDia',cfg.cfsWireDia)+
    input('Paso X (mm)','cfsPitchX',cfg.cfsPitchX)+
    input('Paso Y (mm)','cfsPitchY',cfg.cfsPitchY)+
    input('Anchura máx. lámina (m)','cfsMaxW',cfg.cfsMaxW)+
    input('Longitud máx. lámina (m)','cfsMaxL',cfg.cfsMaxL)+
    input('Solape estándar (mm)','cfsLap',cfg.cfsLap),
    v=>transact(()=>{d.precastConfig={...cfg,cfsWireDia:+v.cfsWireDia,cfsPitchX:+v.cfsPitchX,cfsPitchY:+v.cfsPitchY,cfsMaxW:+v.cfsMaxW,cfsMaxL:+v.cfsMaxL,cfsLap:+v.cfsLap}}),'Guardar')
  }
  return dialog('Configuración de prefabricado',
   '<div class="band">Segmentación, elevación y armadura</div>'+
   input('Longitud máx. panel (m)','maxLen',cfg.maxLen)+
   input('Peso máx. grúa (kg)','maxWeight',cfg.maxWeight)+
   input('Junta entre paneles (mm)','jointGap',cfg.jointGap)+
   input('Densidad hormigón (kg/m³)','density',cfg.density)+
   input('Tipo de pieza de izado','lifterType',cfg.lifterType,['Anclaje esférico 2,5t','Anclaje plano 5,0t','Bucle de cable 4,0t'])+
   input('Diámetro armadura prefabricada (mm)','rebarDia',cfg.rebarDia)+
   input('Separación armadura (mm)','rebarStep',cfg.rebarStep),
   v=>transact(()=>{d.precastConfig={...cfg,maxLen:Number(String(v.maxLen).replace(',','.')),maxWeight:+v.maxWeight,jointGap:+v.jointGap,density:+v.density,lifterType:v.lifterType,rebarDia:+v.rebarDia,rebarStep:+v.rebarStep}}),'Guardar',520)
 }
 if(k==='preSplit'){
  const targets=selected.filter(e=>['wall','floor'].includes(e.k)&&e.b&&!e.pin)
  const list=targets.length?targets:d.items.filter(e=>e.k==='wall'&&e.l===S.level&&!e.pin).slice(0,1)
  if(!list.length){toast('Seleccione un muro o forjado para dividir en paneles prefabricados.');return true}
  return dialog('Dividir prefabricado (Split)',
   `<div class="band">Segmentación automática · ${list.length} elemento(s)</div>`+
   input('Longitud máxima de panel (m)','maxLen',cfg.maxLen)+
   input('Junta de dilatación / montaje (mm)','gap',cfg.jointGap)+
   check('Añadir piezas de izado automáticamente','addLifters',true)+
   check('Crear montaje (Assembly) por panel','makeAsm',true),
   v=>{
    const maxL=Math.max(.5,Number(String(v.maxLen).replace(',','.'))||cfg.maxLen)
    const gap=Math.max(0,(Number(v.gap)||0)/1000)
    const created=[]
    transact(()=>{
     d.assemblies??=[]
     let pIdx=(d.items.filter(x=>x.precast).length)+1
     for(const e of list){
      if(e.k==='wall'){
       const L=len(e),n=Math.max(2,Math.ceil(L/maxL)),segL=(L-gap*(n-1))/n
       if(segL<.2)throw Error('El muro es demasiado corto para esta segmentación.')
       for(let i=0;i<n;i++){
        const t0=i*(segL+gap),t1=t0+segL
        const panel=add(d,make('wall',e.l,{
         a:along(e,t0),b:along(e,t1),w:e.w,h:e.h,off:e.off,mat:'Hormigón',
         type:'Panel prefabricado · '+Math.round(e.w*1000)+' mm',mark:'PRE-W'+String(pIdx).padStart(2,'0'),
         precast:{panelNo:pIdx,weight:Math.round(segL*e.h*e.w*cfg.density),jointGap:v.gap}
        }))
        const members=[panel.id]
        if(v.addLifters){
         for(const f of [.22,.78]){
          const m=add(d,make('preMount',e.l,{a:along(panel,segL*f),off:panel.off+panel.h-.12,rot:angle(panel),w:.12,h:.22,mat:'Acero',type:cfg.lifterType,targetId:panel.id,precast:{panelNo:pIdx}}))
          members.push(m.id)
         }
        }
        if(v.makeAsm){
         const aid=++d.seq
         d.assemblies.push({id:aid,name:panel.mark,category:'Panel prefabricado',ids:members})
         for(const id of members){const it=get(d,id);if(it){it.assemblyId=aid;it.assemblyName=panel.mark}}
        }
        created.push(...members);pIdx++
       }
       d.items=d.items.filter(x=>x.id!==e.id&&x.host!==e.id)
      }else{
       const x0=Math.min(e.a[0],e.b[0]),x1=Math.max(e.a[0],e.b[0]),z0=Math.min(e.a[1],e.b[1]),z1=Math.max(e.a[1],e.b[1])
       const W=x1-x0,n=Math.max(2,Math.ceil(W/1.2)),bw=(W-gap*(n-1))/n
       for(let i=0;i<n;i++){
        const a=[x0+i*(bw+gap),z0],b=[x0+i*(bw+gap)+bw,z1]
        const slab=add(d,make('floor',e.l,{a,b,w:0,h:e.h,off:e.off,mat:'Hormigón',type:'Placa alveolar prefabricada',mark:'PRE-S'+String(pIdx).padStart(2,'0'),precast:{panelNo:pIdx,weight:Math.round(bw*(z1-z0)*e.h*cfg.density)}}))
        created.push(slab.id);pIdx++
       }
       d.items=d.items.filter(x=>x.id!==e.id)
      }
     }
     S.ids=created
    })
    toast(`Prefabricado: ${created.length} elementos/piezas generados.`)
   },'Dividir',500)
 }
 if(k==='preMount'){
  const types=['Anclaje esférico 2,5t','Anclaje de izado 5,0t','Casquillo roscado M20','Tubo de inyección corrugado','Pletina de soldadura embebida']
  return dialog('Piezas de montaje prefabricadas',
   input('Tipo de pieza','type',types[0],types)+
   input('Posición','pos','Coronación (2 puntos)',['Coronación (2 puntos)','Base (2 conectores)','Centro'])+
   input('Capacidad de carga (kN)','cap',25),
   v=>{
    if(cur&&cur.b){
     return transact(()=>{
      const L=len(cur),pts=v.pos.startsWith('Centro')?[.5]:[.22,.78],off=v.pos.startsWith('Base')?cur.off:cur.off+cur.h-.12
      const ids=pts.map(f=>add(d,make('preMount',cur.l,{a:along(cur,L*f),off,rot:angle(cur),w:.12,h:.22,mat:'Acero',type:v.type,targetId:cur.id,notes:'Capacidad '+v.cap+' kN'})).id)
      S.ids=ids
     })
    }
    begin('preMount',{type:v.type,w:.12,h:.22,mat:'Acero',notes:'Capacidad '+v.cap+' kN'})
   },cur?.b?'Colocar en panel':'Colocar',470)
 }
 if(k==='preRebar'){
  const targets=selected.filter(acceptsBars)
  const list=targets.length?targets:d.items.filter(e=>e.precast&&acceptsBars(e))
  if(!list.length){toast('Seleccione paneles o elementos de hormigón para armar con reglas de prefabricado.');return true}
  return transact(()=>{
   const r={...barDefaults,cover:cfg.cover,diameter:cfg.rebarDia,spacing:cfg.rebarStep,direction:'Ambas',face:'Ambas',mass:Math.round(Math.PI/4*cfg.rebarDia**2*7.85)/1000}
   let n=0
   for(const e of list){
    try{reinforcement(d,e,r);e.bars=structuredClone(r);e.cover=cfg.cover;n++}catch{}
   }
   S.style='Rayos X'
   toast(`Armadura prefabricada aplicada a ${n} panel(es).`)
  })
 }
 if(k==='preShop'){
  const panels=d.items.filter(e=>e.precast||e.assemblyName)
  const number='PT-'+String(sheetKeys(d).length+1).padStart(2,'0')
  const l=newLayout(number,'Plano de taller · Prefabricado')
  l.paper='A2';l.author='Detallado Prefabricado GABI';l.date=new Date().toLocaleDateString('es-ES')
  l.ports.push(port('three',175,160,1),port('schedule',430,175,2))
  const key='v'+(d.seq+1)
  transact(()=>{
   d.seq++
   d.views[key]={base:'sheet',name:titleOf(l),layout:l}
  })
  switchView(key)
  toast(`Plano de taller ${number} generado (${panels.length} piezas prefabricadas).`)
  return true
 }
 if(k==='preCAM'){
  const panels=d.items.filter(e=>e.precast||e.k==='wall'&&e.mat==='Hormigón'||e.k==='floor'&&e.mat==='Hormigón')
  return dialog('Exportación CAM (Unitechnik / PXML)',
   `<div class="band">Producción automatizada de prefabricados</div>
   <p>Elementos de hormigón exportables: <b>${panels.length}</b></p>`+
   input('Formato CAM','fmt','PXML 1.3 (.pxml)',['PXML 1.3 (.pxml)','Unitechnik 7.0 (.uni)'])+
   check('Incluir geometría de armadura y mallazo','incRebar',true)+
   check('Incluir piezas de montaje e izado','incMount',true),
   v=>{
    const isPxml=v.fmt.startsWith('PXML')
    if(isPxml){
     const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<PXML_Document xmlns="http://progress-m.com/ProgressXML/Version1">\n  <DocInfo><MajorVersion>1</MajorVersion><MinorVersion>3</MinorVersion><Project>${esc(d.name)}</Project></DocInfo>\n  <Order><OrderNo>${esc(d.info.numero||'001')}</OrderNo>\n${panels.map((p,i)=>{
      const L=Math.round((p.b?len(p):p.w)*1000),H=Math.round(p.h*1000),T=Math.round((p.k==='wall'?p.w:p.h)*1000)
      const bars=p.bars?reinforcement(d,p):null
      return `    <Product ElementNo="${esc(p.mark||'P'+(i+1))}" Type="${esc(p.type)}" LengthMM="${L}" HeightMM="${H}" ThicknessMM="${T}" WeightKG="${p.precast?.weight||Math.round(L*H*T*2.5e-6)}">\n      <Slab PartType="${p.k}" Material="${esc(p.mat)}"/>${bars&&v.incRebar?`\n      <Steel Count="${bars.count}" TotalLengthM="${bars.total.toFixed(2)}" MassKG="${bars.mass.toFixed(2)}" DiaMM="${p.bars.diameter}"/>`:''}\n    </Product>`
     }).join('\n')}\n  </Order>\n</PXML_Document>\n`
     saveBlob(xml,d.name+'-precast.pxml','application/xml')
    }else{
     const lines=['HEADER','VERSION 7.0','PROJECT '+d.name,'UNITS MM']
     panels.forEach((p,i)=>{
      const L=Math.round((p.b?len(p):p.w)*1000),H=Math.round(p.h*1000),T=Math.round((p.k==='wall'?p.w:p.h)*1000)
      lines.push('SLABDATE '+(p.mark||'P'+(i+1))+' '+L+' '+H+' '+T+' '+(p.precast?.weight||Math.round(L*H*T*2.5e-6)))
      lines.push(`CONTOUR 0 0 ${L} 0 ${L} ${H} 0 ${H}`)
      if(p.bars&&v.incRebar){const b=reinforcement(d,p);lines.push(`RODSTOCK DIA=${p.bars.diameter} COUNT=${b.count} MASS=${b.mass.toFixed(2)}`)}
     })
     lines.push('END')
     saveBlob(lines.join('\r\n'),d.name+'-precast.uni','text/plain')
    }
    toast('Archivo CAM exportado.')
   },'Exportar CAM',500)
 }
 return false
}

export function precastGeometry3D(e,{box,rod,line,h,w,L,x,z}){
 const k=e.k
 if(k==='rebarPath'){
  const s=e.rebarSpec||{dia:12,barLen:1.2,step:200},r=s.dia/2000,step=s.step/1000,n=Math.max(2,Math.min(120,Math.floor(L/step)))
  rod([-x,h/2,0],[x,h/2,0],r,'#145284')
  for(let i=0;i<=n;i++){
   const px=-x+i*L/n
   rod([px,0,-s.barLen/2],[px,0,s.barLen/2],r,'#a44729')
   if(s.shape?.includes('U')||s.shape?.includes('Estribo'))rod([px,0,s.barLen/2],[px,h,s.barLen/2],r,'#a44729')
  }
 }else if(k==='rebarMorph'){
  const s=e.rebarSpec||{dia:16,count:6,stirrupDia:10,stirrupStep:180},r=s.dia/2000,sr=s.stirrupDia/2000
  const hw=w/2,hh=h/2
  for(let i=0;i<s.count;i++){
   const a=i/s.count*Math.PI*2
   rod([-x,hh+Math.sin(a)*hh*.8,Math.cos(a)*hw*.8],[x,hh+Math.sin(a)*hh*.8,Math.cos(a)*hw*.8],r,'#c92b6c')
  }
  const n=Math.max(2,Math.min(80,Math.floor(L/(s.stirrupStep/1000))))
  for(let i=0;i<=n;i++){
   const px=-x+i*L/n
   rod([px,.02,-hw],[px,.02,hw],sr,'#145284');rod([px,h-.02,-hw],[px,h-.02,hw],sr,'#145284')
   rod([px,.02,-hw],[px,h-.02,-hw],sr,'#145284');rod([px,.02,hw],[px,h-.02,hw],sr,'#145284')
  }
 }else if(k==='mesh'||k==='meshSheet'){
  const s=e.meshSpec||{dia:8,px:150,py:150},r=Math.max(.004,s.dia/2000)
  const dx=Math.max(.1,s.px/1000),dz=Math.max(.1,s.py/1000)
  const nx=Math.min(45,Math.max(2,Math.floor(L/dx))),nz=Math.min(45,Math.max(2,Math.floor(w/dz)))
  for(let i=0;i<=nx;i++){const px=-x+i*L/nx;rod([px,h/2,-z],[px,h/2,z],r,'#236b9c')}
  for(let j=0;j<=nz;j++){const pz=-z+j*w/nz;rod([-x,h/2,pz],[x,h/2,pz],r,'#236b9c')}
 }else if(k==='preMount'){
  rod([0,0,0],[0,h*.8,0],.014,'#d97a16')
  box(0,h*.85,0,.06,.05,.06,'#e89a2a')
  box(0,.02,0,.09,.02,.09,'#6c757d')
 }
}
