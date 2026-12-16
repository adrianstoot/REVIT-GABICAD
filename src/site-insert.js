// Massing & Site (Show Mass, Place Mass, Model by Face, Parking, Subdivide, Property Line, Graded Region) & Insert/Link/Import (Topography CSV, DWF, Decal, Point Cloud, Coordination Model, PDF/Image, gbXML, Load Group, Insert from File).
import {add,get,len,angle,along,dist,make,kinds,validate,annotation} from './model.js'
import {esc,num,areaOf} from './plan.js'
import {featureDialog} from './feature-ui.js'
import {terrainTIN,contours} from './tin.js'
import {openMassFormDialog,openDivideSurfaceDialog,openModelByFaceDialog} from './massing.js'

import {processBIM} from './delivery.js'
export function siteInsertCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,begin,status,choose,refresh,read,importItems,switchView,isPlan,saveBlob,doc}){
 const cur=selected[0]
 // --- MASSING & SITE ---
 if(k==='massShow'){
  S.showMass=!S.showMass
  if(S.showMass)S.cats=S.cats.filter(c=>c!=='mass')
  refresh()
  toast(S.showMass?'Mostrar masa activado en la vista actual.':'Mostrar masa según visibilidad de vista.')
  return true
 }
 if(k==='massPlace'){
  return openMassFormDialog(d,null,S,{dialog,transact,input,check,toast},'Prisma rectangular')
 }
 if(k==='editMass'){
  const mass=selected.find(e=>e.k==='mass')||d.items.find(e=>e.k==='mass')
  if(!mass)return openMassFormDialog(d,null,S,{dialog,transact,input,check,toast},'Óvalo apuntado (Ojiva / Bóveda)')
  return openMassFormDialog(d,mass,S,{dialog,transact,input,check,toast})
 }
 if(k==='divideSurface'){
  const mass=selected.find(e=>e.k==='mass')||d.items.find(e=>e.k==='mass')
  if(!mass){toast('Seleccione o coloque primero una masa conceptual para dividir su superficie.');return true}
  return openDivideSurfaceDialog(d,mass,S,{dialog,transact,input,check,toast})
 }
 if(['faceWall','faceFloor','faceRoof','faceGlass','wallFace'].includes(k)){
  const mass=selected.find(e=>e.k==='mass')||d.items.find(e=>e.k==='mass')
  if(!mass){toast('Seleccione o coloque primero una masa conceptual para convertir sus caras en elementos constructivos.');return true}
  return openModelByFaceDialog(k,d,mass,S,{dialog,transact,input,check,toast})
 }
 if(k==='parking'){
  return dialog('Componente de aparcamiento',
   input('Tipo de plaza','type','Plaza estándar 2,50 × 5,00 m',['Plaza estándar 2,50 × 5,00 m','Plaza accesible PMR 3,60 × 5,00 m','Plaza carga VE 2,70 × 5,00 m'])+
   input('Número de plazas en batería','count',1)+
   input('Ángulo (°)','rot',0),
   v=>{
    const w=v.type.includes('3,60')?3.6:v.type.includes('2,70')?2.7:2.5
    const n=Math.max(1,Math.min(30,Math.round(Number(v.count)||1)))
    const rot=(Number(v.rot)||0)*Math.PI/180
    if(n>1){
     return transact(()=>{
      const ids=[]
      for(let i=0;i<n;i++)ids.push(add(d,make('parking',S.level,{a:[-12+i*w,10],w,h:.04,off:0,rot,type:v.type,accessible:v.type.includes('PMR')})).id)
      S.ids=ids
     })
    }
    begin('parking',{type:v.type,w,h:.04,rot,accessible:v.type.includes('PMR')})
   },'Colocar',470)
 }
 if(k==='subdivide'){
  begin('subdivide',{type:'Subdivisión pavimentada',mat:'Arena',h:.08,off:-.28})
  status('Subdividir sólido topográfico: indique dos esquinas opuestas sobre el terreno.')
  return true
 }
 if(k==='propertyLine'){
  const lines=d.items.filter(e=>e.k==='propertyLine')
  const area=lines.length>=3?Math.abs(lines.reduce((s,e)=>s+(e.a[0]*e.b[1]-e.b[0]*e.a[1])/2,0)):0
  return dialog('Línea de propiedad (PropertyLine API · Revit 2027)',
   `<div class="band">Linderos actuales: ${lines.length} tramos · Superficie estimada: ${num(area,2)} m²</div>`+
   input('Método de creación','mode','Crear por tabla de distancias y rumbos',['Crear por tabla de distancias y rumbos','Crear por boceto en planta'])+
   input('Anchura parcela E-O (m)','dx',24)+
   input('Fondo parcela N-S (m)','dz',18),
   v=>{
    if(v.mode.includes('boceto')){begin('propertyLine',{type:'Línea de propiedad',mat:'Rojo'});return}
    const dx=Math.max(2,Number(String(v.dx).replace(',','.'))||24),dz=Math.max(2,Number(String(v.dz).replace(',','.'))||18)
    const pts=[[-dx/2,-dz/2],[dx/2,-dz/2],[dx/2,dz/2],[-dx/2,dz/2]]
    const bearings=['N 90° 00\' E','S 00° 00\' E','S 90° 00\' O','N 00° 00\' O']
    return transact(()=>{
     const ids=pts.map((p,i)=>add(d,make('propertyLine',0,{a:p,b:pts[(i+1)%4],w:.04,h:.04,off:0,mat:'Rojo',type:'Línea de propiedad',bearing:bearings[i],label:`${bearings[i]} · ${num(dist(p,pts[(i+1)%4]),2)} m`})).id)
     S.ids=ids
    })
   },'Crear línea de propiedad',510)
 }
 if(k==='graded'){
  const site=selected.find(e=>e.k==='site')||d.items.find(e=>e.k==='site')
  if(!site){toast('No hay sólido topográfico en el proyecto para nivelar.');return true}
  if(site.topoPoints?.length){featureDialog({d,doc,S,modal,dialog,saveBlob,transact,choose,switchView},'grade',site);return true}
  const area=areaOf(site)
  return dialog('Región nivelada (Desmonte y terraplén)',
   `<div class="band">Terreno origen: ${esc(site.type)} · Superficie: ${num(area,1)} m²</div>`+
   input('Cota propuesta media (desfase en m)','delta','-0,35')+
   input('Nuevo espesor sólido topográfico (m)','thick',num(site.h,2))+
   check('Demoler terreno existente en fase actual','demolishOld',true),
   v=>{
    const delta=Number(String(v.delta).replace(',','.'))||0
    const thick=Math.max(.1,Number(String(v.thick).replace(',','.'))||site.h)
    const cut=delta<0?Math.abs(delta)*area:0,fill=delta>0?delta*area:0,net=fill-cut
    return transact(()=>{
     if(v.demolishOld)site.demolished=Math.max(site.created??0,d.phases.indexOf(S.phase))
     const graded=add(d,make('site',site.l,{a:site.a.slice(),b:site.b.slice(),h:thick,off:site.off+delta,mat:site.mat,type:'Región nivelada',earthwork:{cut,fill,net},notes:`Desmonte: ${num(cut,2)} m³ · Terraplén: ${num(fill,2)} m³ · Neto: ${num(net,2)} m³`}))
     S.ids=[graded.id]
     toast(`Movimiento de tierras: Desmonte ${num(cut,1)} m³ · Terraplén ${num(fill,1)} m³ · Neto ${num(net,1)} m³.`)
    })
   },'Crear región nivelada',500)
 }

 // --- INSERT / LINK / IMPORT ---
 if(k==='editSubElements'){
  const target=selected.find(e=>['site','floor','roof'].includes(e.k))||d.items.find(e=>e.k==='site')
  if(!target){toast('Seleccione un sólido topográfico, suelo o cubierta para modificar subelementos.');return true}
  if(location.protocol!=='file:'){featureDialog({d,doc,S,modal,dialog,saveBlob,transact,choose,switchView},'surface',target);return true}
  const x0=Math.min(target.a[0],target.b[0]),x1=Math.max(target.a[0],target.b[0])
  const z0=Math.min(target.a[1],target.b[1]),z1=Math.max(target.a[1],target.b[1])
  const mx=(x0+x1)/2,mz=(z0+z1)/2
  const defPts=target.topoPoints?.length>=3?target.topoPoints:[[x0,z0,0],[x1,z0,0],[x1,z1,0],[x0,z1,0],[mx,mz,target.k==='site'?0.45:-0.08]]
  dialog('Modificar subelementos (Puntos de elevación · X, Y, Z)',
   `<div class="band">${esc(target.type)} · ID ${target.id}</div>
   <p>Edita las cotas <code>X, Y, Z (m)</code> de cada vértice/punto interior para crear pendientes de drenaje en suelos o topografía 3D con curvas de nivel.</p>
   <textarea name="pts" rows="7" style="width:100%;font-family:Consolas,monospace">${defPts.map(r=>r.map(v=>Number(v).toFixed(2)).join(', ')).join('\n')}</textarea>`,
   v=>{
    const rows=v.pts.split(/\r?\n/).map(l=>l.trim().split(/[;,\s]+/).map(Number)).filter(r=>r.length>=3&&r.every(Number.isFinite))
    if(rows.length<3)throw Error('Indique al menos 3 puntos X, Y, Z válidos.')
    return transact(()=>{
     if(target.pin)throw Error('El elemento está bloqueado.')
     target.topoPoints=rows
     if(target.k==='site'){
      const xs=rows.map(r=>r[0]),zs=rows.map(r=>r[1])
      target.a=[Math.min(...xs),Math.min(...zs)];target.b=[Math.max(...xs),Math.max(...zs)]
     }
    },'Modificar subelementos')
   },'Aplicar elevaciones',520)
  return true
 }
 if(k==='topo'){
  dialog('Vincular / Importar topografía (CSV / XYZ)',
   '<div class="band">Generar sólido topográfico 3D desde puntos XYZ</div>'+
   '<p>Pega coordenadas <code>X, Y, Z</code> (una por línea) o carga un archivo CSV/TXT de levantamiento topográfico.</p>'+
   `<textarea name="pts" rows="6" style="width:100%;font-family:Consolas,monospace">-15,-10,-0.6\n15,-10,-0.2\n15,10,0.4\n-15,10,-0.3\n0,0,0.85</textarea>`+
   `<button type="button" class="standard" id="loadTopoFile">Cargar archivo CSV/XYZ…</button>`,
   v=>{
    const rows=v.pts.split(/\r?\n/).map(l=>l.trim().split(/[;,\s]+/).map(Number)).filter(r=>r.length>=3&&r.every(Number.isFinite))
    if(rows.length<3)throw Error('Indique al menos 3 puntos X, Y, Z válidos.')
    const xs=rows.map(r=>r[0]),ys=rows.map(r=>r[1]),zs=rows.map(r=>r[2])
    const minZ=Math.min(...zs)
    return transact(()=>{
     const e=add(d,make('site',0,{a:[Math.min(...xs),Math.min(...ys)],b:[Math.max(...xs),Math.max(...ys)],h:.65,off:minZ-.65,mat:'Césped',type:`Topografía (${rows.length} puntos)`,topoPoints:rows}))
     ;(d.links??=[]).push({name:`Topografía (${rows.length} pts)`,ids:[e.id],kind:'topo'})
     S.ids=[e.id]
    },'Generar topografía 3D')
   },'Generar topografía',540)
  const loadBtn=modal.querySelector('#loadTopoFile')
  if(loadBtn)loadBtn.onclick=()=>read('.csv,.xyz,.txt',raw=>{
   const ta=modal.querySelector('[name=pts]')
   if(ta){ta.value=raw.trim();toast('Archivo CSV/XYZ cargado en el editor de puntos.')}
  })
  return true
 }
 if(k==='cloud'){
  return dialog('Nube de puntos (Point Cloud · LAS / LAZ / E57 / XYZ / PTS / PLY)',
   '<div class="band">Escáner láser LiDAR 3D</div>'+
   input('Origen','src','Generar nube LiDAR de muestra (1 500 pts)',['Generar nube LiDAR de muestra (1 500 pts)','Importar archivo .xyz / .pts / .csv…','Abrir LAS / LAZ / E57…'])+
   input('Coloración','colorMode','Por elevación (Z)',['Por elevación (Z)','RGB real','Intensidad gris'])+
   input('Tamaño de punto (px)','ptSize',3),
   v=>{
    if(v.src.startsWith('Abrir')){
     const pick=document.createElement('input')
     pick.type='file';pick.accept='.las,.laz,.e57'
     const level=S.level
     pick.onchange=async()=>{
      try{
       const file=pick.files[0];if(!file)return
       if(file.size>160*1024*1024)throw Error('El fichero supera el límite local de 160 MiB.')
       toast('Leyendo puntos de '+file.name+'…')
       const data=await new Promise((ok,fail)=>{const reader=new FileReader()
        reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=()=>fail(reader.error);reader.readAsDataURL(file)})
       const r=await processBIM({op:'scan',ext:file.name.split('.').pop().toLowerCase(),data,limit:50000})
       if(doc()!==d||!d.levels[level])throw Error('El proyecto ha cambiado. Vuelve a abrir la nube.')
       const ok=transact(()=>{
        const e=add(d,make('cloud',level,{a:[0,0],w:Math.max(.1,r.span[0]),h:Math.max(.1,r.span[2]),depth:r.span[1],off:0,type:'Nube · '+file.name,cloudPts:r.points,cloudCount:r.total,cloudOrigin:r.origin,colorMode:v.colorMode,ptSize:+v.ptSize||3}))
        ;(d.links??=[]).push({name:file.name,ids:[e.id],kind:'cloud'});S.ids=[e.id]
       },'Importar nube de puntos')
       if(ok){S.cam.base=null;switchView('three');toast(r.points.length+' de '+r.total+' puntos · origen local centrado')}
      }catch(error){toast(error.message)}
     }
     pick.click();return
    }
    if(v.src.startsWith('Importar')){
     setTimeout(()=>read('.xyz,.pts,.csv,.txt,.ply',(raw,name)=>{
      const pts=[]
      for(const line of raw.split(/\r?\n/)){
       const nums=line.trim().split(/[;,\s]+/).map(Number)
       if(nums.length>=3&&nums.slice(0,3).every(Number.isFinite))pts.push(nums.slice(0,6))
       if(pts.length>=6000)break
      }
      if(!pts.length)throw Error('No se encontraron puntos X Y Z válidos.')
      transact(()=>{
       const e=add(d,make('cloud',S.level,{a:[0,0],w:10,h:4,off:0,type:'Nube · '+name,cloudPts:pts,colorMode:v.colorMode,ptSize:+v.ptSize||3}))
       ;(d.links??=[]).push({name,ids:[e.id],kind:'cloud'});S.ids=[e.id]
      })
     }),0)
     return
    }
    const pts=[]
    for(let i=0;i<1500;i++){
     const x=(Math.random()-.5)*16,z=(Math.random()-.5)*10
     const wallEdge=i%3===0
     const y=wallEdge?Math.random()*6.2:Math.sin(x*.4)*Math.cos(z*.4)*.35
     const px=wallEdge?(i%2?8:-8):x
     pts.push([Number(px.toFixed(2)),Number(y.toFixed(2)),Number(z.toFixed(2))])
    }
    return transact(()=>{
     const e=add(d,make('cloud',0,{a:[0,0],w:16,h:6.2,off:0,type:'Nube LiDAR muestra (1500 pts)',cloudPts:pts,colorMode:v.colorMode,ptSize:+v.ptSize||3}))
     ;(d.links??=[]).push({name:'LiDAR-Muestra.pts',ids:[e.id],kind:'cloud'});S.ids=[e.id]
    })
   },'Insertar nube de puntos',520)
 }
 if(k==='decal'||k==='decalTypes'){
  d.decalTypes??=[{name:'Cuadro decorativo',url:'',brightness:1,reflectivity:.15}]
  if(k==='decalTypes'){
   return dialog('Tipos de estampado (Decal Types)',
    `<div class="band">Biblioteca de estampados (${d.decalTypes.length})</div>`+
    `<div class="list" style="max-height:110px">${d.decalTypes.map(t=>`<p style="margin:4px 6px"><b>${esc(t.name)}</b> · Brillo ${t.brightness}</p>`).join('')}</div>`+
    input('Nuevo tipo de estampado','name','Señalización / Logo')+
    input('Brillo (0–2)','brightness','1,0')+
    input('Reflectividad (0–1)','reflectivity','0,2'),
    v=>{
     if(!v.name.trim())throw Error('Indique el nombre del tipo.')
     transact(()=>{d.decalTypes.push({name:v.name.trim(),url:'',brightness:Number(String(v.brightness).replace(',','.'))||1,reflectivity:Number(String(v.reflectivity).replace(',','.'))||.2})})
    },'Añadir tipo',480)
  }
  return dialog('Colocar estampado 3D (Decal)',
   input('Tipo de estampado','dtype',d.decalTypes[0].name,d.decalTypes.map(t=>t.name))+
   input('Anchura (m)','w','1,8')+
   input('Altura (m)','h','1,1')+
   input('Elevación de base (m)','off','1,1'),
   v=>{
    const w=Number(String(v.w).replace(',','.'))||1.8,h=Number(String(v.h).replace(',','.'))||1.1,off=Number(String(v.off).replace(',','.'))||1.1
    begin('decal',{type:v.dtype,w,h,off,mat:'Azul',label:v.dtype})
   },'Colocar estampado',460)
 }
 if(['linkpdf','importpdf','linkimg','importImage'].includes(k)){
  const isPdf=k.includes('pdf'),isLink=k.startsWith('link')
  if(!isPlan())switchView('p'+S.level)
  return dialog((isLink?'Vincular ':'Importar ')+(isPdf?'PDF':'Imagen'),
   `<div class="band">Referencia 2D en planta actual (${esc(d.levels[S.level].name)})</div>`+
   input('Anchura en proyecto (m)','w',14)+
   input('Altura en proyecto (m)','h',10)+
   input('Opacidad (0,1–1,0)','op','0,85')+
   '<label><span>Archivo (PNG/JPG/SVG/PDF)</span><input type="file" id="rasterFile" accept="image/*,.pdf"></label>'+
   '<p class="muted">Si no seleccionas archivo se colocará un marco de referencia calibrable en planta.</p>',
   v=>{
    const file=modal.querySelector('#rasterFile')?.files?.[0]
    const w=Math.max(.5,Number(String(v.w).replace(',','.'))||14),h=Math.max(.5,Number(String(v.h).replace(',','.'))||10)
    const op=Math.max(.1,Math.min(1,Number(String(v.op).replace(',','.'))||.85))
    const finish=(dataUrl,name)=>{
     transact(()=>{
      const e=add(d,make('rasterRef',S.level,{a:[-w/2,-h/2],b:[w/2,h/2],w:0,h:.01,label:name,type:(isPdf?'PDF · ':'Imagen · ')+name,dataUrl,opacity:op}))
      if(isLink)(d.links??=[]).push({name,ids:[e.id],kind:isPdf?'pdf':'image'})
      S.ids=[e.id]
     })
    }
    if(file&&file.type.startsWith('image/')){
     const reader=new FileReader()
     reader.onload=()=>finish(reader.result,file.name)
     reader.readAsDataURL(file)
     return
    }
    finish('',file?.name||(isPdf?'Plano-referencia.pdf':'Calco-imagen.png'))
   },'Colocar en planta',520)
 }
 if(k==='dwf'){
  if(!isPlan())switchView('p'+S.level)
  return dialog('Marcas de revisión DWF (DWF Markup)',
   input('Título de revisión','label','Revisar encuentro fachada')+
   input('Estado','state','Abierta',['Abierta','En revisión','Resuelta'])+
   input('Autor','author',d.info.autor||'Revisor BIM'),
   v=>begin('dwfMarkup',{type:'Marca DWF · '+v.state,label:v.label,notes:v.author+' · '+v.state}),'Colocar marca DWF',470)
 }
 if(k==='coord'){
  return dialog('Modelo de coordinación (NWC / IFC / OBJ / GBI)',
   '<p>Vincula un modelo externo de coordinación como referencia semitransparente bloqueada. Compatible con vistas aceleradas 2027.3.</p>'+
   input('Tipo de modelo','src','Cargar archivo .gbi / .ifc / .dxf',['Cargar archivo .gbi / .ifc / .dxf','Generar modelo de contexto urbano (Forma 2027)']),
   v=>{
    if(v.src.includes('Forma')){
     return transact(()=>{
      const ids=[]
      for(const [x,z,dx,dz,h] of [[-24,-8,10,12,12],[22,-6,11,14,15],[-22,16,14,9,9],[20,16,12,10,10]]){
       ids.push(add(d,make('mass',0,{a:[x,z],b:[x+dx,z+dz],h,off:-.5,mat:'Piedra',type:'Contexto Forma · Edificio colindante',pin:true})).id)
      }
      ;(d.links??=[]).push({name:'Forma-Contexto-Urbano.nwc',ids,kind:'coord'})
      S.ids=[]
      toast('Modelo de coordinación de contexto añadido (4 volúmenes colindantes).')
     })
    }
    setTimeout(()=>read('.gbi,.json',(raw,name)=>importItems(validate(JSON.parse(raw)).items,'Coord · '+name)),0)
   },'Vincular',520)
 }
 if(k==='gbxml'){
  return dialog('Importar / Exportar gbXML (Modelo energético)',
   '<p>Importa espacios y zonas térmicas desde un archivo <code>.xml</code> gbXML, o exporta el proyecto actual a gbXML 7.03.</p>',
   ()=>{
    setTimeout(()=>read('.xml,.gbxml',(raw,name)=>{
     const matches=[...raw.matchAll(/<Space[^>]*>[\s\S]*?<Name>(.*?)<\/Name>[\s\S]*?<\/Space>/gi)]
     if(!matches.length)throw Error('El archivo gbXML no contiene nodos <Space>.')
     transact(()=>{
      const ids=[]
      matches.forEach((m,i)=>{
       const col=i%4,row=Math.floor(i/4)
       ids.push(add(d,make('room',S.level,{a:[col*4.2,row*4.2],b:[col*4.2+4,row*4.2+4],type:'Espacio',label:m[1].trim()||'Espacio '+(i+1)})).id)
      })
      ;(d.links??=[]).push({name,ids,kind:'gbxml'});S.ids=ids
     })
     toast(`gbXML importado: ${matches.length} espacios añadidos.`)
    }),0)
   },'Importar archivo gbXML…',500)
 }
 if(k==='addGroup'){
  read('.gbi,.json',(raw,name)=>{
   const src=validate(JSON.parse(raw))
   const gid=d.seq+1
   const list=src.items.map(e=>({...e,groupId:gid,groupName:name.replace(/\.gbi$/i,'')}))
   importItems(list,null)
   toast(`Grupo «${name}» cargado con ${list.length} elementos.`)
  })
  return true
 }
 if(k==='fromfile'){
  read('.gbi,.json',(raw,name)=>{
   const src=validate(JSON.parse(raw))
   const views=Object.entries(src.views||{}).filter(([,v])=>v.base&&v.base!=='sheet')
   const twoD=src.items.filter(e=>annotation(e.k))
   dialog('Insertar desde archivo · '+name,
    `<p>Vistas encontradas: <b>${views.length}</b> · Elementos 2D/anotación: <b>${twoD.length}</b></p>`+
    check('Importar vistas y tablas de planificación','incViews',true)+
    check('Importar elementos 2D en el nivel actual','inc2d',true),
    v=>transact(()=>{
     if(v.incViews)for(const [,vw] of views){d.views['v'+(++d.seq)]=structuredClone(vw)}
     if(v.inc2d)for(const e of twoD){add(d,{...structuredClone(e),l:S.level})}
     toast('Elementos insertados desde '+name)
    }),'Insertar')
  })
  return true
 }
 return false
}

export function siteGeometry3D(e,{box,rod,line,h,w,L,x,z}){
 const k=e.k
 if(k==='parking'){
  box(0,.015,0,w,.03,5,'#5c636a')
  for(const s of [-1,1])box(s*(w/2-.06),.035,0,.1,.02,5,'#f8f9fa')
  box(0,.035,-2.45,w,.02,.1,'#f8f9fa')
  if(e.accessible)box(0,.04,0,.9,.01,.9,'#1c7ed6')
 }else if(k==='subdivide'){
  box(0,h/2,0,L,h,w,'#d6ccc2')
 }else if(k==='propertyLine'){
  rod([-x,.08,0],[x,.08,0],.025,'#c92a2a')
  box(-x,.12,0,.18,.24,.18,'#c92a2a');box(x,.12,0,.18,.24,.18,'#c92a2a')
 }else if(k==='decal'){
  box(0,h/2,0,w,h,.025,'#4dabf7')
  box(0,h/2,.015,w*.92,h*.88,.01,'#ffffff')
 }else if(k==='scope'){
  const pts=[[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z],[-x,h,-z],[x,h,-z],[x,h,z],[-x,h,z]]
  const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]
  for(const [a,b] of edges)line(pts[a],pts[b],'#2f9e44')
 }else if(k==='brace'){
  const dy=(e.endOff??3)-e.off
  rod([-x,0,0],[x,dy,0],w*.55,'#3b82d6',true)
 }else if(k==='dormer'){
  box(0,h*.45,0,L,h*.9,w,'#f1f3f5')
  box(0,h*.95,0,L+.25,.14,w+.25,'#495057')
 }else if(k==='roofExtrude'){
  const segs=8,arch=Math.max(.5,w*.22)
  for(let i=0;i<segs;i++){
   const t0=(i/segs-.5)*w,t1=((i+1)/segs-.5)*w
   const y0=Math.cos((i/segs-.5)*Math.PI)*arch,y1=Math.cos(((i+1)/segs-.5)*Math.PI)*arch
   box(0,(y0+y1)/2+h/2,(t0+t1)/2,L,h,(w/segs)*1.08,'#e9ecef')
  }
 }
}

// Inverse-Distance Weighting (IDW) height interpolator for Toposolids & Sloped Sub-Element Floors
export function evalTopoHeight(pts,x,z){
 let wSum=0,vSum=0
 for(const [px,pz,py] of pts){
  const d2=(x-px)*(x-px)+(z-pz)*(z-pz)
  if(d2<1e-6)return py
  const w=1/(d2*Math.sqrt(d2)+1e-4)
  wSum+=w;vSum+=w*py
 }
 return wSum?vSum/wSum:0
}

// 2D Topographic Contour Lines (Curvas de nivel) + Spot Elevation Points using Marching Squares
export function renderTopoContours2D(e,screen,s,color){
 const pts=e.topoPoints
 if(!pts||pts.length<3)return ''
 if(e.occt?.trianglesTIN){
  const tin=terrainTIN(pts),step=Math.max(.25,Math.ceil((tin.max-tin.min)/20)*.25)
  const pts2=arr=>arr.map(p=>screen(p).join(',')).join(' ')
  const regions=e.earthwork?.regions||[]
  return '<g pointer-events="none" fill="none" stroke="#816243" stroke-width=".75">'+contours(tin,step,regions).map(r=>'<polyline points="'+pts2([r.a,r.b])+'"/>').join('')+regions.map(r=>'<polygon points="'+pts2(r.ring)+'" stroke="#773b25" stroke-width="1.5"/>').join('')+'</g>'
 }
 const x0=Math.min(e.a[0],e.b[0]),x1=Math.max(e.a[0],e.b[0])
 const z0=Math.min(e.a[1],e.b[1]),z1=Math.max(e.a[1],e.b[1])
 const nx=16,nz=16,grid=[]
 let zMin=Infinity,zMax=-Infinity
 for(let j=0;j<=nz;j++){
  const row=[]
  for(let i=0;i<=nx;i++){
   const wx=x0+(x1-x0)*i/nx,wz=z0+(z1-z0)*j/nz
   const wy=evalTopoHeight(pts,wx,wz)
   zMin=Math.min(zMin,wy);zMax=Math.max(zMax,wy)
   row.push([wx,wz,wy])
  }
  grid.push(row)
 }
 const span=zMax-zMin
 if(span<.02)return ''
 const step=span>4?1:span>1.5?.5:.25
 let lines='',labels=''
 for(let lv=Math.ceil(zMin/step)*step;lv<zMax;lv+=step){
  let labeled=false
  const major=Math.abs(Math.round(lv)-lv)<.02
  for(let j=0;j<nz;j++){
   for(let i=0;i<nx;i++){
    const c=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]]
    const seg=[]
    for(let ed=0;ed<4;ed++){
     const p=c[ed],q=c[(ed+1)%4]
     if((p[2]<=lv&&q[2]>lv)||(q[2]<=lv&&p[2]>lv)){
      const t=(lv-p[2])/(q[2]-p[2])
      seg.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
     }
    }
    if(seg.length>=2){
     const s0=screen(seg[0]),s1=screen(seg[1])
     lines+=`<line x1="${s0[0].toFixed(1)}" y1="${s0[1].toFixed(1)}" x2="${s1[0].toFixed(1)}" y2="${s1[1].toFixed(1)}" stroke="${major?'#6b4e2e':'#9c7a54'}" stroke-width="${major?1.15:.65}" opacity=".8"/>`
     if(!labeled&&i===Math.floor(nx/2)){
      labeled=true
      const mx=(s0[0]+s1[0])/2,my=(s0[1]+s1[1])/2
      labels+=`<text x="${mx.toFixed(1)}" y="${(my-2).toFixed(1)}" font-size="8.5" text-anchor="middle" stroke="var(--paper)" stroke-width="2.5" paint-order="stroke" fill="#6b4e2e">${num(lv,2)}</text>`
     }
    }
   }
  }
 }
 for(const [px,pz,py] of pts.slice(0,24)){
  const [sx,sy]=screen([px,pz])
  labels+=`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.2" fill="#6b4e2e"/><text x="${(sx+5).toFixed(1)}" y="${(sy+3).toFixed(1)}" font-size="8" fill="#495057" stroke="var(--paper)" stroke-width="2" paint-order="stroke">${num(py,2)}</text>`
 }
 return `<g pointer-events="none">${lines}${labels}</g>`
}
