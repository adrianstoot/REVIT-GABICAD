// Geometry operations, Modify tools, Architectural/Structural extras, Host Wall-on-Wall, Parts & Assemblies, and Contextual Draw helpers.
import {add,get,len,angle,along,dist,project,make,kinds,height,annotation} from './model.js'
import {esc,num} from './plan.js'
import {layered} from './layers.js'
import {SWEEP_PROFILES,extractPickableEdges3D} from './brep-kernel.js'

export const lineworkStyles=['<Por categoría>','Líneas finas','Líneas medias','Líneas anchas','Líneas invisibles','Líneas ocultas','Líneas de proyección superior','Eje']

export function drawPolygonPoints(center,edgePt,sides,circumscribed=false){
 const r0=dist(center,edgePt),a0=Math.atan2(edgePt[1]-center[1],edgePt[0]-center[0])
 const r=circumscribed?r0/Math.cos(Math.PI/sides):r0
 return Array.from({length:sides},(_,i)=>{
  const a=a0+i*2*Math.PI/sides
  return [center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)]
 })
}

export function drawArcPoints(a,b,bulge=.25,segs=14){
 const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)
 if(L<.01)return [a,b]
 const nx=-dz/L,nz=dx/L,h=L*bulge
 const pts=[]
 for(let i=0;i<=segs;i++){
  const t=i/segs,u=Math.sin(t*Math.PI)
  pts.push([a[0]+dx*t+nx*h*u,a[1]+dz*t+nz*h*u])
 }
 return pts
}

export function drawEllipsePoints(a,b,segs=24,partial=false){
 const cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2,rx=Math.abs(b[0]-a[0])/2,rz=Math.abs(b[1]-a[1])/2
 const max=partial?Math.PI:Math.PI*2,n=partial?Math.floor(segs/2):segs
 return Array.from({length:n+1},(_,i)=>{
  const t=i/n*max
  return [cx+rx*Math.cos(t),cz+rz*Math.sin(t)]
 })
}

export function intersectLines(a1,a2,b1,b2){
 const x1=a1[0],y1=a1[1],x2=a2[0],y2=a2[1],x3=b1[0],y3=b1[1],x4=b2[0],y4=b2[1]
 const den=(x1-x2)*(y3-y4)-(y1-y2)*(x3-x4)
 if(Math.abs(den)<1e-8)return null
 const px=((x1*y2-y1*x2)*(x3-x4)-(x1-x2)*(x3*y4-y3*x4))/den
 const py=((x1*y2-y1*x2)*(y3-y4)-(y1-y2)*(x3*y4-y3*x4))/den
 return [px,py]
}

export function geometryCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,begin,status,choose,refresh,switchView}){
 const cur=selected[0]
 if(k==='hostWall'){
  const host=selected.find(e=>e.k==='wall')
  const rooms=d.items.filter(e=>e.k==='room')
  if(!host&&!rooms.length){begin('hostWall');status('Seleccione un muro anfitrión para alojar otro muro encima (Revit 2027).');return true}
  return hostWallDialog(d,host||null,S,{dialog,transact,input,check,choose,toast})
 }
 if(k==='splitFace'){
  const target=selected.find(e=>['wall','floor','roof'].includes(e.k))
  if(!target){begin('splitFace');status('Dividir cara (SF): haga clic en un muro o suelo para dividir y pintar zonas.');return true}
  return splitFaceDialog(d,target,S,{dialog,transact,input,toast})
 }
 if(k==='join'||k==='unjoin'||k==='switchJoin'||k==='cutGeo'){
  if(selected.length>=2){
   const [a,b]=selected
   if(a.pin||b.pin){toast('Desbloquee los elementos antes de modificar uniones.');return true}
   transact(()=>{
    d.joins??=[]
    if(k==='unjoin'){
     d.joins=d.joins.filter(j=>!(j.a===a.id&&j.b===b.id||j.a===b.id&&j.b===a.id))
     if(a.cutBy)a.cutBy=a.cutBy.filter(id=>id!==b.id)
     if(b.cutBy)b.cutBy=b.cutBy.filter(id=>id!==a.id)
    }else if(k==='switchJoin'){
     const rec=d.joins.find(j=>j.a===a.id&&j.b===b.id||j.a===b.id&&j.b===a.id)
     if(rec){[rec.a,rec.b]=[rec.b,rec.a]}
     else d.joins.push({a:b.id,b:a.id,kind:'join'})
    }else if(k==='cutGeo'){
     b.cutBy=[...new Set([...(b.cutBy||[]),a.id])]
     d.joins.push({a:a.id,b:b.id,kind:'cut'})
    }else{
     if(!d.joins.some(j=>j.a===a.id&&j.b===b.id||j.a===b.id&&j.b===a.id))d.joins.push({a:a.id,b:b.id,kind:'join'})
     if(a.b&&b.b&&a.k==='wall'&&b.k==='wall'){
      const pt=intersectLines(a.a,a.b,b.a,b.b)
      if(pt&&dist(pt,a.a)<len(a)+2&&dist(pt,b.a)<len(b)+2){
       a[dist(a.a,pt)<dist(a.b,pt)?'a':'b']=pt.slice()
       b[dist(b.a,pt)<dist(b.b,pt)?'a':'b']=pt.slice()
      }
     }
    }
   })
   toast(k==='unjoin'?'Geometría separada.':k==='switchJoin'?'Orden de unión invertido.':k==='cutGeo'?'Corte booleano aplicado.':'Geometría unida.')
   return true
  }
  begin(k)
  status(k==='unjoin'?'Seleccione dos elementos unidos para separar.':k==='cutGeo'?'Seleccione el elemento cortante y luego el elemento cortado.':'Seleccione el primer elemento para unir geometría.')
  return true
 }
 if(k==='wallJoin'){
  const walls=selected.filter(e=>e.k==='wall')
  const mode=walls[0]?.joinType||'A tope (Butt)'
  dialog('Uniones de muros',
   `<div class="band">Configuración de encuentro de muros</div>`+
   input('Tipo de unión','joinType',mode,['A tope (Butt)','A inglete (Miter)','En escuadra (Square off)'])+
   input('Visualización de unión','display',walls[0]?.joinDisplay||'Limpiar unión',['Limpiar unión','No limpiar unión','Usar configuración de vista'])+
   check('Permitir unión automática en extremos','allow',walls[0]?.allowJoin!==false)+
   `<p class="muted">${walls.length?walls.length+' muros seleccionados.':'Se aplicará a los muros del nivel actual.'}</p>`,
   v=>transact(()=>{
    const targets=walls.length?walls:d.items.filter(e=>e.k==='wall'&&e.l===S.level)
    for(const w of targets){w.joinType=v.joinType;w.joinDisplay=v.display;w.allowJoin=!!v.allow}
   }),'Aplicar',480)
  return true
 }
 if(k==='beamJoin'){
  const targets=selected.filter(e=>['beam','column','brace','truss'].includes(e.k))
  dialog('Uniones de viga y pilar',
   '<div class="band">Recorte y retranqueo estructural</div>'+
   input('Retranqueo inicio (mm)','startCut',Math.round((targets[0]?.startCut||.02)*1000))+
   input('Retranqueo final (mm)','endCut',Math.round((targets[0]?.endCut||.02)*1000))+
   input('Unión de esquina','corner',targets[0]?.beamJoin||'A tope',['A tope','A inglete','Extender hasta eje']),
   v=>transact(()=>{
    const list=targets.length?targets:d.items.filter(e=>e.k==='beam'&&e.l===S.level)
    for(const b of list){b.startCut=Math.max(0,Number(v.startCut)||0)/1000;b.endCut=Math.max(0,Number(v.endCut)||0)/1000;b.beamJoin=v.corner}
   }),'Aplicar',460)
  return true
 }
 if(k==='linework'){
  const targets=selected.length?selected:[]
  const customStyles=(d.extraSettings?.lineStyles?.items||[]).map(x=>x.name).filter(Boolean)
  const allLW=[...new Set([...lineworkStyles,...customStyles])]
  dialog('Tipo de línea (Linework · LW)',
   '<div class="band">Sobrescribir estilo de línea en esta vista</div>'+
   input('Estilo de línea','style',targets[0]?.linework?.[S.view]||allLW[0],allLW)+
   `<p class="muted">${targets.length?targets.length+' elementos seleccionados.':'Seleccione elementos o elija un estilo para aplicar al hacer clic.'}</p>`,
   v=>{
    S.lineworkStyle=v.style
    if(targets.length)transact(()=>{for(const e of targets){e.linework??={};if(v.style===lineworkStyles[0])delete e.linework[S.view];else e.linework[S.view]=v.style}},'Tipo de línea (LW)')
    else{begin('linework');status('Haga clic en un elemento para aplicar estilo de línea: '+v.style)}
   },'Aplicar',460)
  return true
 }
 if(k==='splitGap'){
  dialog('Dividir con separación',input('Separación de junta (mm)','gap',Math.round((S.splitGap||.025)*1000))+'<p>Haga clic sobre un muro o elemento lineal para dividirlo dejando la junta indicada.</p>',v=>{
   const g=Number(String(v.gap).replace(',','.'))/1000
   if(!(g>=.001&&g<=2))throw Error('Indique una separación entre 1 y 2000 mm.')
   S.splitGap=g;begin('splitGap');status('Indique el punto de división con separación ('+Math.round(g*1000)+' mm).')
  },'Activar')
  return true
 }
 if(k==='scaleEdit'){
  if(!selected.length){toast('Seleccione uno o varios elementos para escalar.');return true}
  dialog('Escala (RE)',
   input('Factor de escala','factor','1,5')+
   input('Modo','mode','Numérico',['Numérico','Gráfico (desde centroide)']),
   v=>{
    const f=Number(String(v.factor).replace(',','.'))
    if(!(f>.01&&f<=100))throw Error('El factor de escala debe estar entre 0,01 y 100.')
    const pts=selected.flatMap(e=>[e.a,e.b].filter(Boolean))
    const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[1],0)/pts.length
    const scalePt=p=>[cx+(p[0]-cx)*f,cz+(p[1]-cz)*f]
    return transact(()=>{
     for(const e of selected){
      if(e.pin)throw Error('El elemento '+e.id+' está bloqueado.')
      if(e.host){e.w=Math.max(.1,e.w*f);continue}
      e.a=scalePt(e.a)
      if(e.b)e.b=scalePt(e.b)
      else e.w=Math.max(.02,e.w*f)
     }
    })
   },'Escalar')
  return true
 }
 if(k==='trimSingle'||k==='trimMulti'){
  begin(k)
  status(k==='trimSingle'?'Seleccione primero el límite de recorte y después el elemento a recortar/extender.':'Seleccione el límite y haga clic en varios elementos para recortar/extender.')
  return true
 }
 if(k==='activate'){
  S.showAllDims=!S.showAllDims
  refresh()
  toast(S.showAllDims?'Controles y cotas temporales activados en toda la selección.':'Controles de selección múltiple desactivados.')
  return true
 }
 if(k==='profile'){
  if(!cur||!layered(cur.k)){toast('Seleccione un muro, suelo, cubierta o techo para editar su perfil.');return true}
  dialog('Editar perfil / Inclinación de muro',
   `<div class="band">${esc(cur.type)} · ID ${cur.id}</div>`+
   (cur.k==='wall'
    ?input('Perfil superior de muro','wallProfile',cur.wallProfile||'Rectangular',['Rectangular','Hastial / Dos aguas','Inclinado izquierda','Inclinado derecha','Arco superior'])+
     input('Sobreelevación de perfil (m)','profilePeak',cur.profilePeak??1.4)+
     input('Inclinación de muro (° · Slanted Wall)','slant',cur.slant??0)
    :'')+
   input('Desfase de recorte izquierda (mm)','left',Math.round((cur.cutProfile?.left||0)*1000))+
   input('Desfase de recorte derecha (mm)','right',Math.round((cur.cutProfile?.right||0)*1000)),
   v=>transact(()=>{
    if(cur.k==='wall'){
     cur.wallProfile=v.wallProfile
     cur.profilePeak=Math.max(0,Math.min(10,Number(String(v.profilePeak).replace(',','.'))||0))
     cur.slant=Math.max(-45,Math.min(45,Number(String(v.slant).replace(',','.'))||0))
    }
    cur.cutProfile={left:(Number(v.left)||0)/1000,right:(Number(v.right)||0)/1000}
   },'Editar perfil'), 'Aplicar',480)
  return true
 }
 if(k==='lines'){
  S.showHiddenLines=!S.showHiddenLines
  refresh()
  toast(S.showHiddenLines?'Líneas ocultas visibles en la vista actual.':'Líneas ocultas desactivadas.')
  return true
 }
 if(k==='assembly'){
  if(!selected.length){toast('Seleccione uno o varios elementos para crear un montaje.');return true}
  const count=(d.assemblies||[]).length+1
  dialog('Crear montaje',
   input('Nombre del montaje','name','MNT-'+String(count).padStart(3,'0'))+
   input('Categoría de nomenclatura','cat',kinds[cur.k][0])+
   check('Generar vista 3D y tabla de montaje','createViews',true),
   v=>{
    const name=v.name.trim()
    if(!name)throw Error('Indique el nombre del montaje.')
    return transact(()=>{
     d.assemblies??=[]
     const id=++d.seq,ids=selected.map(e=>e.id)
     d.assemblies.push({id,name,category:v.cat,ids})
     for(const e of selected){e.assemblyId=id;e.assemblyName=name}
     if(v.createViews){
      const vk='v'+(++d.seq)
      d.views[vk]={base:'three',name:'Montaje · '+name,assemblyId:id}
      const sk='v'+(++d.seq)
      d.views[sk]={base:'schedule',name:'Tabla montaje · '+name,schedule:{category:'Todas',by:'mark',op:'Contiene',search:'',sort:'category',desc:false,itemize:true,totals:true}}
     }
    })
   },'Crear montaje',480)
  return true
 }
 if(k==='parts'){
  const targets=selected.filter(e=>layered(e.k)&&e.b)
  if(!targets.length){toast('Seleccione un muro, suelo, techo o cubierta para dividir en piezas por capas.');return true}
  return transact(()=>{
   const created=[]
   for(const e of targets){
    if(e.pin)throw Error('El elemento '+e.id+' está bloqueado.')
    const layers=e.layers||[{fn:'Estructura',mat:e.mat,t:e.k==='wall'?e.w:e.h}]
    if(e.k==='wall'){
     let pos=-e.w/2
     for(const [idx,l] of layers.entries()){
      if(!l.t)continue
      const offset=pos+l.t/2
      const p=add(d,make('part',e.l,{
       a:along(e,0,offset),b:along(e,len(e),offset),w:l.t,h:e.h,off:e.off,mat:l.mat,
       type:`Pieza ${idx+1} · ${l.fn} (${Math.round(l.t*1000)} mm)`,sourceId:e.id,layerFn:l.fn
      }))
      created.push(p.id);pos+=l.t
     }
    }else{
     let top=e.off+e.h
     for(const [idx,l] of layers.entries()){
      if(!l.t)continue
      const p=add(d,make('floor',e.l,{
       a:e.a.slice(),b:e.b.slice(),w:0,h:l.t,off:top-l.t,mat:l.mat,
       type:`Pieza ${idx+1} · ${l.fn} (${Math.round(l.t*1000)} mm)`,sourceId:e.id,layerFn:l.fn,isPart:true
      }))
      created.push(p.id);top-=l.t
     }
    }
    S.hidden.push(e.id)
   }
   S.ids=created
   toast(`Se crearon ${created.length} piezas independientes a partir de las capas.`)
  })
 }
 if((k==='sweep'||k==='revealWall')&&cur&&extractPickableEdges3D(d,cur).length){
  return openSweepEdgeDialog(k,d,cur,S,{dialog,transact,input,check,toast})
 }
 if(['byface','dormer','brace','basewall','sweep','revealWall','soffit','fascia','gutter','slabEdge','roofExtrude'].includes(k)){
  const extra=({
   brace:{mat:'Acero',type:'Tornapunta HEB 160',w:.16,h:.16,off:0,endOff:3},
   basewall:{mat:'Hormigón',type:'Zapata corrida 650 × 350',w:.65,h:.35,off:-.35},
   dormer:{mat:'Enlucido blanco',type:'Buhardilla a dos aguas',h:1.4,off:3},
   byface:{mat:'Vidrio',type:'Hueco por cara',h:.6,off:2.9},
   sweep:{mat:'Piedra',type:'Barrido de muro · Moldura',w:.12,h:.22,off:.05},
   revealWall:{mat:'Grafito',type:'Telar de muro 40 × 60',w:.04,h:.06,off:1.2},
   soffit:{mat:'Enlucido blanco',type:'Cielo raso de alero',h:.06,off:2.92},
   fascia:{mat:'Grafito',type:'Imposta metálica 240 mm',w:.04,h:.24,off:2.96},
   gutter:{mat:'Aluminio',type:'Canalón semicircular 140',w:.14,h:.12,off:2.92},
   slabEdge:{mat:'Hormigón',type:'Borde de losa 350 × 450',w:.35,h:.45,off:-.45},
   roofExtrude:{mat:'Enlucido blanco',type:'Cubierta por extrusión',w:4,h:.35,off:3}
  })[k]
  begin(k,extra)
  return true
 }
 return false
}

export function splitFaceDialog(d,target,S,{dialog,transact,input,toast}){
 const reg=target.faceRegions?.[0]
 dialog('Dividir cara (Split Face · SF)',
  `<div class="band">${esc(target.type)} · ID ${target.id}</div>`+
  input('Orientación del corte','axis',reg?.axis==='v'?'Vertical (a lo largo)':'Horizontal (zócalo)',['Horizontal (zócalo)','Vertical (a lo largo)'])+
  input('Posición de división (0,10 a 0,90)','ratio',reg?.ratio??0.4)+
  input('Material zona A (inferior / izquierda)','matA',reg?.matA||'Piedra',Object.keys(d.colors))+
  input('Material zona B (superior / derecha)','matB',reg?.matB||target.mat,Object.keys(d.colors))+
  `<p class="muted">Divide la cara del elemento en regiones independientes para pintar acabados distintos en 3D (p. ej. zócalo de piedra + enlucido superior).</p>`,
  v=>{
   const r=Math.max(.08,Math.min(.92,Number(String(v.ratio).replace(',','.'))||.4))
   const axis=v.axis.startsWith('Vertical')?'v':'h'
   return transact(()=>{
    if(target.pin)throw Error('El elemento está bloqueado.')
    target.faceRegions=[{axis,ratio:r,matA:v.matA,matB:v.matB}]
   },'Dividir cara (SF)')
  },'Dividir cara',480)
 return true
}

export function hostWallDialog(d,host,S,{dialog,transact,input,check,choose,toast}){
 const rooms=d.items.filter(e=>e.k==='room')
 const defaultMode=host?'Por segmento':'Por habitación'
 const modes=[...(host?['Por segmento']:[]),...(rooms.length?['Por habitación']:[])]
 const roomLabels=rooms.map(r=>`${r.id} · ${r.label||'Habitación'} (${d.levels[r.l]?.name||''})`)
 const chk=check||((l,k,v)=>`<label><input type="checkbox" name="${k}" ${v?'checked':''}> ${esc(l)}</label>`)
 dialog('Alojar muro en otro muro (Host Wall on Wall · Revit 2027)',
  `<div class="band">${host?`Muro anfitrión · ID ${host.id} (${esc(host.type)})`:'Colocación de trasdosado / acabado por habitación'}</div>`+
  input('Modo de colocación (Revit 2027)','mode',defaultMode,modes.length?modes:['Por segmento'])+
  (rooms.length?input('Habitación destino (si modo Por habitación)','room',roomLabels[0],roomLabels):'')+
  input('Tipo de muro alojado','type','Trasdosado / Revestimiento 80 mm')+
  input('Espesor (mm)','w',80)+
  input('Altura (m)','h',host?host.h:2.8)+
  input('Cara anfitriona (Por segmento)','side','Cara exterior',['Cara exterior','Cara interior'])+
  input('Desfase respecto a cara (mm)','gap',0)+
  input('Material','mat','Cedro',Object.keys(d.colors))+
  chk('Recortar automáticamente huecos del muro anfitrión','autoCut',true)+
  chk('Delimitación de habitación (Room Bounding)','roomBounding',false),
  v=>{
   const w=Number(String(v.w).replace(',','.'))/1000,h=Number(String(v.h).replace(',','.'))
   const gap=Number(String(v.gap).replace(',','.'))/1000
   if(!(w>.005&&h>.1))throw Error('Revise el espesor y la altura.')
   if(v.mode==='Por habitación'){
    const rid=Number(String(v.room||'').split(' ')[0]),room=get(d,rid)||rooms[0]
    if(!room)throw Error('No hay ninguna habitación en el proyecto.')
    const pts=room.poly?.length>=3?room.poly:[[room.a[0],room.a[1]],[room.b[0],room.a[1]],[room.b[0],room.b[1]],[room.a[0],room.b[1]]]
    const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[1],0)/pts.length
    const wallsLvl=d.items.filter(e=>e.k==='wall'&&e.l===room.l&&e.b)
    return transact(()=>{
     const created=[]
     for(let i=0;i<pts.length;i++){
      const p1=pts[i],p2=pts[(i+1)%pts.length],L=dist(p1,p2)
      if(L<.15)continue
      const dx=(p2[0]-p1[0])/L,dz=(p2[1]-p1[1])/L
      let nx=-dz,nz=dx
      const mx=(p1[0]+p2[0])/2,mz=(p1[1]+p2[1])/2
      if((cx-mx)*nx+(cz-mz)*nz<0){nx=-nx;nz=-nz}
      const inset=w/2+gap
      const a=[p1[0]+nx*inset,p1[1]+nz*inset],b=[p2[0]+nx*inset,p2[1]+nz*inset]
      const nearWall=wallsLvl.find(wl=>{
       const mid=[mx,mz],proj=along(wl,project(wl,mid))
       return dist(mid,proj)<wl.w/2+.35
      })
      const child=add(d,make('wall',room.l,{
       a,b,w,h,off:0,mat:v.mat,type:v.type.trim()||'Muro alojado (Habitación)',
       wallHost:nearWall?.id||null,hostedRoom:room.id,autoCutOpenings:!!v.autoCut,roomBounding:!!v.roomBounding,created:room.created
      }))
      created.push(child.id)
     }
     S.ids=created
     toast(`Se alojaron ${created.length} muros de acabado alrededor de "${room.label||'Habitación'}".`)
    },'Alojar muros por habitación')
   }
   if(!host)throw Error('Seleccione un muro anfitrión.')
   const sign=v.side==='Cara exterior'?1:-1
   const off=(host.w/2+w/2+gap)*sign
   return transact(()=>{
    const child=add(d,make('wall',host.l,{
     a:along(host,0,off),b:along(host,len(host),off),w,h,off:host.off,mat:v.mat,type:v.type.trim()||'Muro alojado',
     wallHost:host.id,wallOffset:off,autoCutOpenings:!!v.autoCut,roomBounding:!!v.roomBounding,created:host.created
    }))
    S.ids=[child.id]
    toast('Muro alojado creado y vinculado al muro '+host.id+'.')
   },'Alojar muro en muro')
  },'Crear muro alojado',520)
 return true
}

// Phase IV: Pick-3D-Edge Free-Profile Sweep / Swept Blend & True CSG-Carved Wall Reveal Dialog!
export function openSweepEdgeDialog(k,d,host,S,{dialog,transact,input,check,toast}){
 const isReveal=k==='revealWall'
 const edges=extractPickableEdges3D(d,host)
 const edgeOpts=edges.map(ed=>`${ed.edgeId} · ${ed.label}`)
 const profNames=[...Object.keys(SWEEP_PROFILES),'Personalizado']
 dialog(isReveal?'Telar de muro CSG por arista 3D (Wall Reveal · Void Sweep)':'Barrido / Fundido de barrido por arista 3D (Sweep / Swept Blend)',
  `<div class="band">Elemento anfitrión: ${esc(host.type)} · ID ${host.id} (${edges.length} aristas 3D seleccionables)</div>`+
  input('Arista 3D de recorrido (Pick 3D Edge)','edge',edgeOpts[0],edgeOpts)+
  `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+
  input('Perfil 2D cerrado','profile',isReveal?'Ranura en V (Telar)':'Cornisa clásica',profNames)+
  input('Material','mat',isReveal?'Grafito':'Piedra',Object.keys(d.colors))+
  input('Anchura / Profundidad perfil (m)','w',isReveal?'0,10':'0,24')+
  input('Altura perfil (m)','h',isReveal?'0,18':'0,28')+
  input('Escala perfil final (1 = Barrido, ≠1 = Fundido)','endScale','1,0')+
  input('Desfase vertical extra (m)','dy','0,0')+
  `</div>`+
  input('Perfil personalizado 2D (si Personalizado: x,y;x,y;…)','customPts','0,0;0.24,0;0.24,0.12;0.12,0.26;0,0.26')+
  (isReveal?check('Restar geométricamente (CSG booleano) al muro anfitrión','csgCut',true):''),
  v=>{
   const p=s=>Number(String(s).replace(',','.'))
   const eid=String(v.edge).split(' · ')[0]
   const chosen=edges.find(ed=>ed.edgeId===eid)||edges[0]
   const w=Math.max(.02,p(v.w)||.22),h=Math.max(.02,p(v.h)||.26)
   const endScale=Math.max(.1,Math.min(4,p(v.endScale)||1))
   const dy=Number.isFinite(p(v.dy))?p(v.dy):0
   let customProfile=null
   if(v.profile==='Personalizado'){
    customProfile=String(v.customPts||'').split(';').map(pair=>pair.split(',').map(Number)).filter(a=>a.length===2&&a.every(Number.isFinite))
    if(customProfile.length<3)throw Error('El perfil personalizado requiere al menos 3 vértices (x,y;x,y;x,y).')
   }
   const path3D=chosen.pts.map(([x,y,z])=>[x,y+dy,z])
   const a2=[path3D[0][0],path3D[0][2]],b2=[path3D.at(-1)[0],path3D.at(-1)[2]]
   if(Math.hypot(b2[0]-a2[0],b2[1]-a2[1])<.01)b2[0]+=.2
   return transact(()=>{
    const item=add(d,make(k,host.l,{
     a:a2,b:b2,w,h,off:Math.max(-2,path3D[0][1]-d.levels[host.l].y),mat:v.mat,
     type:`${isReveal?'Telar CSG':endScale!==1?'Fundido de barrido':'Barrido 3D'} · ${v.profile}`,
     sweepProfile:v.profile,sweepPath3D:path3D,sweepEndScale:endScale,sweepClosed:!!chosen.closed,
     ...(customProfile?{customProfile}:{}),
     ...(isReveal&&v.csgCut?{wallHostId:host.id}:{})
    }))
    S.ids=[item.id]
    toast(isReveal&&v.csgCut?`Telar CSG #${item.id} sustraído booleanamente del muro #${host.id}.`:`Barrido 3D #${item.id} (${v.profile}) creado sobre arista ${chosen.edgeId}.`)
   },isReveal?'Telar CSG por arista 3D':'Barrido 3D por arista')
  },isReveal?'Crear telar CSG':'Crear barrido 3D',600)
 return true
}

// Phase IV: Convert / Edit Curved Wall (Circular Arc or Rational NURBS B-Spline)
export function openCurveWallDialog(d,wall,S,{dialog,transact,input,toast}){
 const c=wall.curve||{type:'arc',bulge:0.28,segs:28}
 const dx=wall.b[0]-wall.a[0],dz=wall.b[1]-wall.a[1],nx=-dz,nz=dx
 const defCtrl=c.ctrlPts?.length>=3?c.ctrlPts:[
  wall.a.slice(),
  [+(wall.a[0]+dx*.33+nx*.28).toFixed(2),+(wall.a[1]+dz*.33+nz*.28).toFixed(2)],
  [+(wall.a[0]+dx*.67-nx*.18).toFixed(2),+(wall.a[1]+dz*.67-nz*.18).toFixed(2)],
  wall.b.slice()
 ]
 const ctrlStr=defCtrl.map(pt=>pt.join(',')).join('; ')
 const wStr=(c.weights||defCtrl.map(()=>1)).join(', ')
 dialog('Muro curvo paramétrico (Arco exacto / Spline NURBS racional)',
  `<div class="band">Muro #${wall.id} · ${esc(wall.type)} (Admite puertas/ventanas con corte booleano CSG curvo)</div>`+
  input('Tipo de geometría curva','ctype',wall.curve?(c.type==='nurbs'?'Spline NURBS racional':'Arco circular exacto'):'Arco circular exacto',['Recto (sin curva)','Arco circular exacto','Spline NURBS racional'])+
  `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">`+
  input('Flecha / Curvatura Arco (bulge)','bulge',num(c.bulge??0.28,2))+
  input('Segmentos B-Rep (12–64)','segs',c.segs||28)+
  `</div>`+
  input('Puntos de control NURBS (x,z; x,z; …)','ctrl',ctrlStr)+
  input('Pesos racionales NURBS (w1, w2, …)','weights',wStr),
  v=>{
   const p=s=>Number(String(s).replace(',','.'))
   return transact(()=>{
    if(v.ctype.startsWith('Recto')){delete wall.curve;toast('Muro convertido a tramo recto.');return}
    const segs=Math.max(12,Math.min(64,Math.round(p(v.segs)||28)))
    if(v.ctype.includes('NURBS')){
     const ctrlPts=String(v.ctrl||'').split(';').map(s=>s.trim().split(',').map(Number)).filter(a=>a.length===2&&a.every(Number.isFinite))
     if(ctrlPts.length<3)throw Error('Una curva NURBS necesita al menos 3 puntos de control.')
     const weights=String(v.weights||'').split(',').map(s=>Math.max(.1,p(s)||1))
     while(weights.length<ctrlPts.length)weights.push(1)
     wall.a=ctrlPts[0].slice();wall.b=ctrlPts.at(-1).slice()
     wall.curve={type:'nurbs',ctrlPts,weights:weights.slice(0,ctrlPts.length),degree:Math.min(3,ctrlPts.length-1),segs}
    }else{
     const bulge=Number.isFinite(p(v.bulge))?Math.max(-1.2,Math.min(1.2,p(v.bulge))):0.28
     wall.curve={type:'arc',bulge,segs}
    }
    toast(`Muro #${wall.id} actualizado a ${v.ctype} con soporte CSG para huecos curvos.`)
   },'Editar curva de muro')
  },'Aplicar curva B-Rep',560)
 return true
}
