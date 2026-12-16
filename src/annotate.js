// Complete Annotation, Detailing, Symbols, Keynotes, Color Legends, Spell Check, and Revit 2027 Documentation (Tag by Example, Rule-Based Numbering, Isolate Annotations).
import {add,get,len,angle,along,dist,make,kinds,height,annotation} from './model.js'
import {esc,num,areaOf} from './plan.js'
import {DEFAULT_KEYNOTES_TXT,parseRevitKeynotesTxt,exportRevitKeynotesTxt,keynoteLegendRows,REPEATING_DETAILS} from './docs-executive.js'

export const defaultKeynotes=[
 {code:'03 30 00',text:'Hormigón armado in situ'},
 {code:'04 20 00',text:'Fábrica de ladrillo / Mampostería'},
 {code:'05 12 00',text:'Acero estructural laminado S275/S355'},
 {code:'07 21 00',text:'Aislamiento térmico lana mineral'},
 {code:'08 11 00',text:'Puertas metálicas y de madera'},
 {code:'08 44 00',text:'Muro cortina de aluminio y vidrio'},
 {code:'09 29 00',text:'Enlucido y revestimiento interior de yeso'},
 {code:'22 11 00',text:'Red de tuberías de fontanería'},
 {code:'23 31 00',text:'Conductos de climatización HVAC'},
 {code:'26 51 00',text:'Luminarias LED y alumbrado interior'}
]

export const symbolTypes=['Flecha de Norte','Escala gráfica','Línea de eje (CL)','Línea de rotura','Símbolo accesibilidad','Resistencia al fuego EI-60','Marca de alzado']
export const hatchPatterns=['Diagonal 45°','Cuadrícula','Hormigón','Tierra','Aislamiento','Sólido','Región de máscara (Blanco)']

export function annotateCommand(k,d,selected,S,{dialog,modal,transact,input,check,toast,begin,status,choose,refresh,switchView,isPlan,viewInfo}){
 const ensurePlan=()=>{if(!isPlan())switchView('p'+S.level)}
 if(['angular','radial','diameter','arc','spot','coordinate','slope','revision','insulation','siteLabel','matchline'].includes(k)){
  ensurePlan()
  const extra=({
   angular:{type:'Cota angular',label:'90,0°'},
   radial:{type:'Cota radial',label:'R'},
   diameter:{type:'Cota de diámetro',label:'Ø'},
   arc:{type:'Longitud de arco',label:'Arc'},
   spot:{type:'Cota de elevación',label:''},
   coordinate:{type:'Coordenadas N/E',label:''},
   slope:{type:'Cota de pendiente',label:'2,0%'},
   revision:{type:'Nube de revisión',label:'Rev. 01'},
   insulation:{type:'Aislamiento 120 mm',w:.12},
   siteLabel:{type:'Curvas de nivel',label:''},
   matchline:{type:'Línea coincidente',label:'LÍNEA COINCIDENTE'}
  })[k]
  begin(k,extra)
  return true
 }
 if(k==='region'){
  ensurePlan()
  return dialog('Región rellenada / Región de máscara',
   input('Tipo de región','kind','Región rellenada',['Región rellenada','Región de máscara'])+
   input('Patrón de relleno','pattern',hatchPatterns[0],hatchPatterns)+
   input('Ángulo de patrón (°) · Revit 2027.1','rot',0)+
   `<label><span>Color de tramado</span><input type="color" name="color" value="#3c7bb5"></label>`,
   v=>{
    const masking=v.kind==='Región de máscara'
    begin('region',{type:v.kind+' · '+v.pattern,pattern:masking?'Región de máscara (Blanco)':v.pattern,patternRot:Number(v.rot)||0,fillColor:masking?'#ffffff':v.color})
   },'Dibujar región',480)
 }
 if(k==='symbol'){
  ensurePlan()
  return dialog('Colocar símbolo de anotación',
   input('Símbolo','sym',symbolTypes[0],symbolTypes)+
   input('Tamaño en planta (m)','size','1,0')+
   input('Texto adicional','txt',''),
   v=>{
    const w=Math.max(.2,Number(String(v.size).replace(',','.'))||1)
    begin('symbol',{type:v.sym,symbolType:v.sym,w,label:v.txt||v.sym})
   },'Colocar',460)
 }
 if(k==='refTag'){
  ensurePlan()
  const views=Object.keys(d.views).concat(['three','south','north','east','west','section','p0','p1'])
  const opts=[...new Set(views)].map(v=>[v,viewInfo(v)]).filter(([,i])=>i.name)
  return dialog('Referencia de vista',
   `<label><span>Vista de destino</span><select name="target">${opts.map(([v,i])=>`<option value="${esc(v)}">${esc(i.type)} · ${esc(i.name)}</option>`).join('')}</select></label>`+
   input('Texto de referencia','label','VER DETALLE'),
   v=>{
    const info=viewInfo(v.target)
    begin('refTag',{type:'Referencia de vista',targetView:v.target,label:(v.label||'SIM')+' · '+info.name})
   },'Colocar referencia',480)
 }
 if(k==='keynote'){
  ensurePlan()
  d.keynotes??=parseRevitKeynotesTxt(DEFAULT_KEYNOTES_TXT)
  const opts=d.keynotes.map(x=>x.code+' — '+x.text)
  dialog('Nota clave (Keynote · Base .txt CSI/CTE)',
   '<div class="band">Tabla jerárquica de notas clave compatible con Revit (.txt tabulado)</div>'+
   input('Tipo de nota clave','ktype','Nota clave de elemento',['Nota clave de elemento','Nota clave de material','Nota clave de usuario'])+
   input('Clave existente','entry',opts[0],opts)+
   input('O nueva clave (Código)','newCode','')+
   input('Descripción nueva clave','newText','')+
   '<div class="row" style="margin-top:6px"><button type="button" id="knImpTxt" class="standard">Importar .txt Revit</button><button type="button" id="knExpTxt" class="standard">Exportar .txt</button><button type="button" id="knLegend" class="standard">Ver Leyenda de notas clave</button></div>',
   v=>{
    let code=v.entry.split(' — ')[0],text=v.entry.split(' — ').slice(1).join(' — ')
    if(v.newCode.trim()){
     code=v.newCode.trim();text=v.newText.trim()||code
     transact(()=>{d.keynotes.push({code,text,parent:''})})
    }
    begin('keynote',{type:v.ktype,keynoteCode:code,label:code+' · '+text})
   },'Colocar nota clave',580)
  const btnImp=document.querySelector('#modal #knImpTxt')
  if(btnImp)btnImp.onclick=()=>{
   const raw=prompt('Pega archivo de notas clave Revit (.txt tabulado: Código<TAB>Texto<TAB>Padre):',DEFAULT_KEYNOTES_TXT)
   if(!raw?.trim())return
   const parsed=parseRevitKeynotesTxt(raw)
   if(parsed.length)transact(()=>{d.keynotes=parsed;d.keynotesDB=parsed},'Importar notas clave .txt')
  }
  const btnExp=document.querySelector('#modal #knExpTxt')
  if(btnExp)btnExp.onclick=()=>{
   const txt=exportRevitKeynotesTxt(d.keynotes)
   const blob=new Blob([txt],{type:'text/plain'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=d.name+'-Keynotes.txt';a.click()
  }
  const btnLeg=document.querySelector('#modal #knLegend')
  if(btnLeg)btnLeg.onclick=()=>{
   const rows=keynoteLegendRows(d)
   dialog('Leyenda de notas clave del proyecto',rows.length?`<div class="list"><table><thead><tr><th>Clave</th><th>Descripción</th><th>Usos</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.code)}</b></td><td>${esc(r.text)}</td><td>${r.count}</td></tr>`).join('')}</tbody></table></div>`:'<p>Coloque notas clave en planta para poblar la leyenda automáticamente.</p>',null,'',560)
  }
  return true
 }
 if(k==='insulation'){
  ensurePlan()
  return dialog('Detalle 2D / Componente repetido / Aislamiento',
   input('Tipo de detalle 2D','mode','Aislamiento continuo',['Aislamiento continuo',...Object.keys(REPEATING_DETAILS)])+
   input('Anchura / Espesor (m)','w','0,12'),
   v=>{
    const w=Math.max(.03,Number(String(v.w).replace(',','.'))||.12)
    if(v.mode==='Aislamiento continuo')begin('insulation',{w})
    else begin('detail',{w,repeatDetail:v.mode,type:'Detalle repetido · '+v.mode})
   },'Dibujar detalle',460)
 }
 if(k==='tread'||k==='stairPath'){
  ensurePlan()
  const stairs=d.items.filter(e=>e.k==='stairs'&&e.l===S.level)
  if(stairs.length){
   return transact(()=>{
    const ids=[]
    for(const st of stairs){
     const steps=Math.max(2,Math.min(40,Math.ceil(st.h/.18)))
     if(k==='tread'){
      const e=add(d,make('tread',st.l,{a:st.a.slice(),b:st.b.slice(),rot:angle(st),w:st.w,h:.01,targetId:st.id,steps,startNum:1,label:'1–'+steps}))
      ids.push(e.id)
     }else{
      const e=add(d,make('stairPath',st.l,{a:st.a.slice(),b:st.b.slice(),rot:angle(st),w:st.w,h:.01,targetId:st.id,label:'SUBE'}))
      ids.push(e.id)
     }
    }
    S.ids=ids
    toast(k==='tread'?`Numeración de huellas añadida a ${ids.length} escalera(s) (Revit 2027).`:`Camino de escalera añadido a ${ids.length} escalera(s).`)
   })
  }
  begin(k,{label:k==='tread'?'1–18':'SUBE',steps:18,startNum:1})
  return true
 }
 if(k==='span'){
  ensurePlan()
  const floors=d.items.filter(e=>['floor','roof'].includes(e.k)&&e.l===S.level)
  if(floors.length){
   return transact(()=>{
    const f=floors[0],cx=(f.a[0]+f.b[0])/2,cz=(f.a[1]+f.b[1])/2
    const e=add(d,make('span',S.level,{a:[cx,cz],w:1.4,h:.01,rot:0,label:'Dirección luz'}))
    S.ids=[e.id];toast('Símbolo de dirección de luz colocado en forjado.')
   })
  }
  begin('span',{label:'Dirección luz'})
  return true
 }
 if(k==='beamAnno'){
  ensurePlan()
  const beams=d.items.filter(e=>e.k==='beam'&&e.l===S.level)
  if(beams.length){
   return transact(()=>{
    const ids=beams.map(bm=>{
     const mid=[(bm.a[0]+bm.b[0])/2,(bm.a[1]+bm.b[1])/2]
     return add(d,make('beamAnno',bm.l,{a:mid,rot:angle(bm),targetId:bm.id,label:`${bm.type} (${Math.round(bm.w*1000)}×${Math.round(bm.h*1000)})`})).id
    })
    S.ids=ids;toast(`Anotaciones de viga colocadas en ${ids.length} vigas.`)
   })
  }
  begin('beamAnno',{label:'Viga 250×400'})
  return true
 }
 if(k==='legend'||k==='colorDuct'||k==='colorPipe'){
  ensurePlan()
  const mode=k==='colorDuct'?'Conductos':k==='colorPipe'?'Tuberías':'Habitaciones'
  const palette=['#8ecae6','#ffb703','#90be6d','#f28482','#b5838d','#a8dadc','#e9c46a','#9b5de5']
  return dialog('Leyenda de relleno de color · '+mode,
   '<div class="band">Esquema de color activo en la vista</div>'+
   input('Esquema','scheme',mode==='Habitaciones'?'Por nombre de habitación':mode==='Conductos'?'Por caudal / sistema':'Por sistema de tubería',
    mode==='Habitaciones'?['Por nombre de habitación','Por superficie','Por departamento']:['Por caudal / sistema','Por velocidad','Por diámetro / sección'])+
   check('Activar relleno de color en vista actual','apply',true),
   v=>{
    S.colorScheme=v.apply?{mode,scheme:v.scheme,palette}:null
    const items=mode==='Habitaciones'?d.items.filter(e=>e.k==='room'&&e.l===S.level):d.items.filter(e=>(mode==='Conductos'?['duct','flex']:['pipe','flexPipe']).includes(e.k)&&e.l===S.level)
    const entries=[...new Set(items.map(e=>mode==='Habitaciones'?(e.label||e.type):(e.system||e.type)))].slice(0,8)
    const legendEntries=(entries.length?entries:['Zona A','Zona B','Zona C']).map((name,i)=>({name,color:palette[i%palette.length]}))
    transact(()=>{
     d.views[S.view]={...d.views[S.view],colorScheme:S.colorScheme}
     const e=add(d,make('legend',S.level,{a:[-10,-6],w:3.2,h:.01,type:'Leyenda · '+v.scheme,label:v.scheme,legendEntries}))
     S.ids=[e.id]
    })
    refresh()
   },'Colocar leyenda',480)
 }
 if(k==='spell'){
  const issues=[]
  const typos={abitacion:'habitación',salon:'Salón',banio:'Baño',cosina:'Cocina',puera:'Puerta',ventna:'Ventana',ormigon:'Hormigón',aluminioo:'Aluminio',estuctura:'Estructura',proyecto1:'Proyecto 1'}
  for(const e of d.items){
   for(const field of ['label','notes','mark','type']){
    const val=e[field]
    if(!val||typeof val!=='string')continue
    for(const [bad,good] of Object.entries(typos)){
     if(val.toLowerCase().includes(bad))issues.push({id:e.id,field,val,bad,good})
    }
    if(/\s{2,}/.test(val))issues.push({id:e.id,field,val,bad:'  ',good:' '})
   }
  }
  return dialog('Comprobar ortografía (ES / EN)',
   `<div class="band">Revisión de textos, etiquetas, comentarios y habitaciones</div>
   <p>Elementos analizados: <b>${d.items.length}</b> · Sugerencias detectadas: <b>${issues.length}</b></p>
   <div class="list">${issues.length?issues.map((x,i)=>check(`ID ${x.id} (${x.field}): «${x.val}» → «${x.good}»`,'fix_'+i,true)).join(''):'<p style="padding:8px">No se encontraron errores ortográficos en el proyecto.</p>'}</div>`,
   issues.length?v=>transact(()=>{
    issues.forEach((x,i)=>{
     if(!v['fix_'+i])return
     const e=get(d,x.id);if(!e||e.pin)return
     e[x.field]=e[x.field].replace(new RegExp(x.bad,'gi'),x.good)
    })
   }):null,'Corregir seleccionados',540)
 }
 // Revit 2027.2 Tag by Example
 if(k==='tagByExample'){
  ensurePlan()
  const tagged=d.items.filter(e=>e.l===S.level&&e.tags?.[S.view])
  const sample=selected.find(e=>e.tags?.[S.view])||tagged[0]
  const mode=sample?.tags?.[S.view]?.mode||'categoryTag'
  const cats=[...new Set(d.items.filter(e=>e.l===S.level&&!annotation(e.k)).map(e=>e.k))]
  return dialog('Etiquetar por ejemplo (Revit 2027.2)',
   `<div class="band">Ejemplo de origen: ${sample?esc(kinds[sample.k][0]+' · '+sample.type):'Estándar (Marca con directriz)'}</div>`+
   input('Filtrar categoría anfitriona','cat',sample?.k||cats[0]||'wall',cats.map(c=>c+' · '+kinds[c][0]))+
   input('Estilo de etiqueta copiado','mode',mode,['categoryTag','materialTag','multiTag'])+
   check('Mantener misma directriz y desfase','keepOffset',true)+
   check('Solo elementos sin etiqueta','onlyNew',true),
   v=>{
    const catKey=v.cat.split(' · ')[0]
    const dx=sample?.tags?.[S.view]?.dx??.45,dz=sample?.tags?.[S.view]?.dz??-.55,leader=sample?.tags?.[S.view]?.leader??true
    const targets=d.items.filter(e=>e.l===S.level&&e.k===catKey&&(!v.onlyNew||!e.tags?.[S.view]))
    if(!targets.length)throw Error('No hay elementos anfitriones coincidentes en este nivel.')
    transact(()=>{for(const e of targets){e.tags??={};e.tags[S.view]={mode:v.mode,leader,dx,dz}}})
    toast(`Etiquetar por ejemplo: ${targets.length} etiquetas creadas.`)
   },'Aplicar etiquetas',520)
 }
 // Revit 2027.3 Isolate Annotations
 if(k==='isolateAnnotations'){
  S.isolateAnnotations=!S.isolateAnnotations
  refresh()
  toast(S.isolateAnnotations?'Modo Aislar anotaciones activado (Revit 2027.3): el modelo queda atenuado para editar anotaciones.':'Modo Aislar anotaciones desactivado.')
  return true
 }
 // Revit 2027 Rule-Based Numbering
 if(k==='ruleNumbering'){
  const cats=[...new Set(d.items.filter(e=>!annotation(e.k)||e.k==='room').map(e=>e.k))]
  const toLetters=(idx,upper)=>{
   let s='',n=Math.max(1,idx)
   while(n>0){n--;s=String.fromCharCode((upper?65:97)+(n%26))+s;n=Math.floor(n/26)}
   return s
  }
  const rooms=d.items.filter(e=>e.k==='room')
  const roomFor=e=>{
   const pt=e.b?[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]:e.a
   const r=rooms.find(rm=>rm.l===e.l&&pt[0]>=Math.min(rm.a[0],rm.b[0])-.4&&pt[0]<=Math.max(rm.a[0],rm.b[0])+.4&&pt[1]>=Math.min(rm.a[1],rm.b[1])-.4&&pt[1]<=Math.max(rm.a[1],rm.b[1])+.4)
   return r?(r.mark||r.label||'HAB').slice(0,5).toUpperCase():'EXT'
  }
  return dialog('Numeración basada en reglas (Revit 2027)',
   '<div class="band">Plantilla automática de numeración por parámetros y particiones</div>'+
   input('Categoría','cat',cats[0]||'door',cats.map(c=>c+' · '+kinds[c][0]))+
   input('Prefijo','prefix','P-')+
   input('Sufijo','suffix','')+
   input('Separador','sep','-')+
   input('Formato de secuencia','seqFmt','Números (01, 02…)',['Números (01, 02…)','Letras MAYÚSCULAS (A, B…)','Letras minúsculas (a, b…)'])+
   input('Partición','partition','Por nivel',['Ninguna','Por nivel','Por habitación','Por tipo'])+
   input('Número inicial','start',1)+
   input('Dígitos (relleno ceros)','pad',2)+
   input('Excluir si tipo/marca contiene','exclude','')+
   input('Orden espacial','order','Izquierda → Derecha, Arriba → Abajo',['Izquierda → Derecha, Arriba → Abajo','ID ascendente','Por longitud'])+
   check('Resolver huecos existentes','fillGaps',true),
   v=>{
    const catKey=v.cat.split(' · ')[0],start=Math.max(1,parseInt(v.start)||1),pad=Math.max(1,Math.min(5,parseInt(v.pad)||2))
    const excl=(v.exclude||'').trim().toLowerCase()
    const list=d.items.filter(e=>e.k===catKey&&!e.pin&&(!excl||!(e.type+' '+(e.mark||'')).toLowerCase().includes(excl)))
    if(!list.length)throw Error('No hay elementos modificables en esa categoría.')
    if(v.order.startsWith('Izquierda'))list.sort((a,b)=>a.l-b.l||Math.round(a.a[1]*2)-Math.round(b.a[1]*2)||a.a[0]-b.a[0])
    else if(v.order.startsWith('Por longitud'))list.sort((a,b)=>len(b)-len(a))
    else list.sort((a,b)=>a.id-b.id)
    const counters=new Map()
    transact(()=>{
     d.numberingRules??=[]
     d.numberingRules.push({cat:catKey,prefix:v.prefix,suffix:v.suffix,sep:v.sep,seqFmt:v.seqFmt,partition:v.partition,start,pad})
     for(const e of list){
      const part=v.partition==='Por nivel'?'N'+(e.l+1):v.partition==='Por habitación'?roomFor(e):v.partition==='Por tipo'?e.type.slice(0,3).toUpperCase():''
      const n=counters.get(part)??start
      counters.set(part,n+1)
      const token=v.seqFmt?.startsWith('Letras MAY')?toLetters(n,true):v.seqFmt?.startsWith('Letras min')?toLetters(n,false):String(n).padStart(pad,'0')
      e.mark=[v.prefix,part,token,v.suffix].filter(Boolean).join(v.sep)
     }
    },'Numeración por reglas')
    toast(`Numeración aplicada a ${list.length} elementos (${kinds[catKey][0]}).`)
   },'Aplicar numeración',580)
 }
 return false
}

export function renderAnnotation2D(e,d,S,s,{a,b,x,y,L,w,t,h,color,ink,selected,text}){
 const k=e.k
 if(k==='angular'){
  const r=Math.max(24,Math.min(65,L*.45)),ang=Math.abs(angle(e)*180/Math.PI)
  const val=e.label&&e.label!=='90,0°'?e.label:num(ang,1)+'°'
  return `<path d="M${-t} 0H${t}M${-t} 0L${-t+r} ${-r}" stroke="${color}"/><path d="M${-t+r*.7} 0A${r*.7} ${r*.7} 0 0 0 ${-t+r*.5} ${-r*.5}" stroke="${color}"/>${text(-t+r*.9,-r*.35,val,10)}`
 }
 if(k==='radial'||k==='diameter'){
  const val=(k==='radial'?'R ':'Ø ')+S.format(len(e)*(k==='diameter'?2:1))
  return `<path d="M${-t} 0H${t}M${t-6} -3L${t} 0L${t-6} 3" stroke="${color}"/><circle cx="${-t}" cy="0" r="2.5" fill="${color}"/>${text(0,-6,val,10)}`
 }
 if(k==='arc'){
  const bulge=L*.18
  return `<path d="M${-t} 0Q0 ${-bulge*2} ${t} 0" stroke="${color}" stroke-width="1.2"/>${text(0,-bulge-6,'⌒ '+S.format(len(e)*1.08),10)}`
 }
 if(k==='spot'){
  const elev=d.levels[e.l].y+e.off
  return `<circle r="6" fill="${ink}" stroke="${color}"/><path d="M-9 0H9M0 -9V9M0 0L0 -6A6 6 0 0 1 6 0ZM0 0L0 6A6 6 0 0 1 -6 0Z" fill="${color}"/>${text(24,-4,(elev>=0?'+':'')+num(elev,2)+' m',10)}`
 }
 if(k==='coordinate'){
  const N=e.a[1],E=e.a[0]
  return `<path d="M-7 0H7M0 -7V7M0 0L16 -16H64" stroke="${color}"/>${text(42,-20,'N '+num(-N,2),9)}${text(42,-7,'E '+num(E,2),9)}`
 }
 if(k==='slope'){
  const pct=e.label||'2,0%'
  return `<path d="M${-t} 0H${t}M${t-7} -4L${t} 0L${t-7} 4" stroke="${color}" stroke-width="1.2"/>${text(0,-7,pct,10)}`
 }
 if(k==='region'){
  const fc=e.fillColor||'#3c7bb5',mask=e.pattern?.includes('máscara')
  let hatch=''
  if(!mask){
   const step=Math.max(7,Math.min(18,Math.min(L,w)/6))
   for(let p=-w;p<L+w;p+=step)hatch+=`M${-t+Math.max(0,p)} ${-h+Math.max(0,-p)}L${-t+Math.min(L,p+w)} ${-h+Math.min(w,L-p)}`
  }
  return `<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="${mask?'var(--paper)':fc+'28'}" stroke="${selected?color:fc}" stroke-width="1"/>`+(hatch?`<path d="${hatch}" stroke="${fc}" stroke-width=".6" opacity=".65"/>`:'')
 }
 if(k==='revision'){
  let dPath='',step=14,arcs=[]
  const seg=(x0,y0,x1,y1)=>{
   const n=Math.max(2,Math.round(Math.hypot(x1-x0,y1-y0)/step))
   for(let i=0;i<n;i++){
    const ax=x0+(x1-x0)*i/n,ay=y0+(y1-y0)*i/n,bx=x0+(x1-x0)*(i+1)/n,by=y0+(y1-y0)*(i+1)/n
    arcs.push(`M${ax} ${ay}A${step*.6} ${step*.6} 0 0 1 ${bx} ${by}`)
   }
  }
  seg(-t,-h,t,-h);seg(t,-h,t,h);seg(t,h,-t,h);seg(-t,h,-t,-h)
  dPath=arcs.join('')
  return `<path d="${dPath}" stroke="${selected?color:'#d6206e'}" stroke-width="1.4" fill="none"/>${text(0,4,e.label||'Rev. 01',10)}`
 }
 if(k==='insulation'){
  const n=Math.max(3,Math.min(160,Math.round(L/Math.max(8,w*.55)))),dx=L/n
  let p=''
  for(let i=0;i<n;i++){
   const x0=-t+i*dx,xm=x0+dx/2,x1=x0+dx
   p+=`M${x0} ${h}Q${xm} ${-h*1.3} ${x1} ${h}M${x0} ${-h}Q${xm} ${h*1.3} ${x1} ${-h}`
  }
  return `<path d="${p}" stroke="${color}" stroke-width=".85" fill="none"/>`
 }
 if(k==='refTag'){
  return `<g ${e.targetView?`data-openview="${esc(e.targetView)}" style="cursor:pointer"`:''}><rect x="-38" y="-11" width="76" height="22" rx="3" fill="${ink}" stroke="${color}" stroke-width="1.1"/>${text(0,4,e.label||'REF',10)}</g>`
 }
 if(k==='tread'){
  const n=Math.min(24,e.steps||14)
  let out=''
  for(let i=0;i<n;i++)out+=text(-t+(i+.5)*L/n,4,String((e.startNum||1)+i),9)
  return out
 }
 if(k==='stairPath'){
  return `<path d="M${-t+6} 0H${t-6}M${t-13} -5L${t-5} 0L${t-13} 5" stroke="${color}" stroke-width="1.4"/><circle cx="${-t+6}" cy="0" r="3" fill="${color}"/>${text(0,-8,e.label||'SUBE',10)}`
 }
 if(k==='keynote'){
  return `<path d="M0 0L22 -18H78" stroke="${color}"/><rect x="22" y="-29" width="60" height="18" fill="${ink}" stroke="${color}"/>${text(52,-16,e.keynoteCode||e.label||'03 30',9.5)}`
 }
 if(k==='legend'){
  const rows=e.legendEntries||[{name:'Elemento',color:'#8ecae6'}]
  const lh=22+rows.length*18
  return `<rect x="0" y="0" width="160" height="${lh}" fill="var(--paper)" stroke="${color}" stroke-width="1"/>${text(80,15,e.label||'Leyenda',10.5)}`+rows.map((r,i)=>`<rect x="8" y="${22+i*18}" width="18" height="12" fill="${esc(r.color)}" stroke="#444" stroke-width=".6"/><text x="32" y="${32+i*18}" font-size="10" fill="currentColor" stroke="none">${esc(r.name)}</text>`).join('')
 }
 if(k==='symbol'){
  const r=Math.max(14,w/2)
  if(e.symbolType?.includes('Norte'))return `<circle r="${r}" fill="${ink}" stroke="${color}"/><path d="M0 ${-r}L${r*.45} ${r*.7}L0 ${r*.35}L${-r*.45} ${r*.7}Z" fill="${color}"/>${text(0,-r-5,'N',11)}`
  return `<circle r="${r}" fill="${ink}" stroke="${color}"/><path d="M${-r} 0H${r}M0 ${-r}V${r}" stroke="${color}"/>${text(0,r+12,e.label||'',9.5)}`
 }
 if(k==='span'){
  const r=Math.max(18,w/2)
  return `<path d="M${-r} 0H${r}M${-r+7} -5L${-r} 0L${-r+7} 5M${r-7} -5L${r} 0L${r-7} 5M-6 -10V10M6 -10V10" stroke="${color}" stroke-width="1.2"/>`
 }
 if(k==='beamAnno'){
  return `<rect x="-44" y="-9" width="88" height="18" fill="${ink}" stroke="${color}" stroke-width=".8"/>${text(0,3.5,e.label||'Viga',9)}`
 }
 if(k==='siteLabel'){
  const elev=d.levels[e.l].y+e.off
  return `<path d="M${-t} 0H${t}" stroke="#5b7a3d" stroke-dasharray="6 3"/>${text(0,-4,'Cota '+num(elev,2)+' m',9.5)}`
 }
 if(k==='matchline'){
  return `<path d="M${-t} 0H${t}" stroke="#1a1a1a" stroke-width="2.4" stroke-dasharray="14 6 4 6"/>${text(0,-8,e.label||'LÍNEA COINCIDENTE',9.5)}`
 }
 if(k==='callout'){
  const cfg=d.extraSettings?.calloutTag||{},rad=Number(cfg.radius)||11,cCol=selected?color:(cfg.color||'#1d6ac7')
  return `<g ${e.targetView?`data-openview="${esc(e.targetView)}" style="cursor:pointer"`:''}><rect x="${-t}" y="${-h}" width="${L}" height="${w}" rx="8" fill="none" stroke="${cCol}" stroke-width="1.4" stroke-dasharray="10 4"/><circle cx="${t}" cy="${-h}" r="${rad}" fill="${ink}" stroke="${cCol}" stroke-width="1.2"/>${text(t,-h+3.5,e.calloutNum||'1',10)}</g>`
 }
 if(k==='rasterRef'){
  return e.dataUrl?`<image x="${-t}" y="${-h}" width="${L}" height="${w}" href="${e.dataUrl}" preserveAspectRatio="none" opacity="${e.opacity??.85}"/><rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="none" stroke="${selected?color:'#68829e'}" stroke-dasharray="4 3"/>`:`<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="#eef4fa" stroke="${color}" stroke-dasharray="4 3"/>${text(0,4,e.label||'Imagen / PDF',10)}`
 }
 if(k==='dwfMarkup'){
  return `<rect x="${-t}" y="${-h}" width="${L}" height="${w}" fill="#e6394618" stroke="#d92b3a" stroke-width="1.6" stroke-dasharray="6 3"/>${text(0,4,'DWF · '+(e.label||'Revisión'),10)}`
 }
 return null
}
