// GABI-Flow (Dynamo 4.2 True Dynamic Visual DAG Evaluator & Interactive Port-to-Port Canvas) + Dynamo Player!
import {add,make,kinds} from './model.js'
import {esc,num} from './plan.js'

export const playerScripts=[
 {id:'grid_cols',name:'Retícula estructural automática',desc:'Crea pilares en intersecciones según parámetros X/Y.',params:[{k:'nx',l:'Columnas X',v:'4'},{k:'ny',l:'Filas Y',v:'3'},{k:'step',l:'Separación (m)',v:'4.5'}],
  run:(d,S,p)=>{
   const nx=Math.max(2,Math.min(12,+p.nx||4)),ny=Math.max(2,Math.min(12,+p.ny||3)),step=Math.max(1.5,+p.step||4.5)
   const ids=[]
   for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    ids.push(add(d,make('column',S.level,{a:[(i-(nx-1)/2)*step,(j-(ny-1)/2)*step],w:.35,h:3.3,mat:'Hormigón',type:'Pilar Dynamo 350×350'})).id)
   }
   return {ids,msg:`Dynamo Player: ${ids.length} pilares creados (${nx}×${ny} @ ${step} m).`}
  }},
 {id:'renumber_rooms',name:'Renumerar habitaciones por planta',desc:'Asigna marcas secuenciales H101, H102… ordenadas por nivel y posición.',params:[{k:'prefix',l:'Prefijo',v:'H'}],
  run:(d,S,p)=>{
   const rooms=d.items.filter(e=>e.k==='room').sort((a,b)=>a.l-b.l||a.a[0]-b.a[0])
   rooms.forEach((r,i)=>{r.mark=(p.prefix||'H')+(r.l+1)+String(i+1).padStart(2,'0')})
   return {ids:rooms.map(r=>r.id),msg:`Dynamo Player: ${rooms.length} habitaciones renumeradas.`}
  }},
 {id:'align_heights',name:'Igualar altura de todos los muros del nivel',desc:'Ajusta todos los muros no fijados del nivel actual a la altura indicada.',params:[{k:'h',l:'Altura objetivo (m)',v:'3.30'}],
  run:(d,S,p)=>{
   const h=Math.max(.5,Number(String(p.h).replace(',','.'))||3.3)
   const walls=d.items.filter(e=>e.k==='wall'&&e.l===S.level&&!e.pin)
   walls.forEach(w=>{delete w.topLevel;w.h=h})
   return {ids:walls.map(w=>w.id),msg:`Dynamo Player: ${walls.length} muros ajustados a ${h} m.`}
  }},
 {id:'facade_curtain',name:'Pabellón perimetral de muro cortina',desc:'Genera un recinto rectangular acristalado con cubierta plana.',params:[{k:'w',l:'Anchura X (m)',v:'10'},{k:'d',l:'Fondo Z (m)',v:'6'},{k:'h',l:'Altura (m)',v:'3.4'}],
  run:(d,S,p)=>{
   const w=Math.max(2,+p.w||10),dep=Math.max(2,+p.d||6),h=Math.max(2,+p.h||3.4)
   const pts=[[-w/2,-dep/2],[w/2,-dep/2],[w/2,dep/2],[-w/2,dep/2]],ids=[]
   for(let i=0;i<4;i++)ids.push(add(d,make('glass',S.level,{a:pts[i],b:pts[(i+1)%4],h,off:0,type:'Muro cortina Dynamo'})).id)
   ids.push(add(d,make('roof',S.level,{a:pts[0],b:pts[2],h:.25,off:h,type:'Cubierta Dynamo'})).id)
   return {ids,msg:`Dynamo Player: pabellón de ${w}×${dep} m creado (${ids.length} elementos).`}
  }}
]

export const nodeCatalog={
 'Number':{cat:'Entrada',color:'#495057',inputs:[],defVal:'5'},
 'String':{cat:'Entrada',color:'#495057',inputs:[],defVal:'Muro Dynamo'},
 'Range':{cat:'Listas',color:'#5c7cfa',inputs:['start','step','count'],defVal:'-4, 2.5, 4'},
 'Math.Add':{cat:'Matemáticas',color:'#ae3ec9',inputs:['a','b'],defVal:'0'},
 'Math.Multiply':{cat:'Matemáticas',color:'#ae3ec9',inputs:['a','b'],defVal:'1'},
 'Point.ByCoords':{cat:'Geometría',color:'#0c8599',inputs:['x','z'],defVal:'-4, 6'},
 'Wall.ByCurve':{cat:'Revit',color:'#1971c2',inputs:['origin','length','height','width'],defVal:'Muro Dynamo'},
 'Column.ByPoint':{cat:'Revit',color:'#1971c2',inputs:['point','height','width'],defVal:'Pilar Dynamo'},
 'Floor.ByRect':{cat:'Revit',color:'#1971c2',inputs:['origin','width','depth'],defVal:'Suelo Dynamo'},
 'Elements.ByCategory':{cat:'Revit',color:'#1864ab',inputs:[],defVal:'wall'},
 'Watch':{cat:'Salida',color:'#2b8a3e',inputs:['in'],defVal:'—'}
}

const defaultGraph={
 name:'Muro paramétrico DAG',
 nodes:[
  {id:1,type:'Number',title:'Longitud (m)',x:18,y:24,val:'8'},
  {id:2,type:'Number',title:'Altura (m)',x:18,y:106,val:'3.2'},
  {id:3,type:'Number',title:'Espesor (m)',x:18,y:188,val:'0.25'},
  {id:4,type:'Point.ByCoords',title:'Point.ByCoords',x:210,y:34,val:'-4, 6'},
  {id:5,type:'Wall.ByCurve',title:'Wall.ByCurveAndHeight',x:430,y:76,val:'Muro Dynamo'},
  {id:6,type:'Watch',title:'Watch (Salida)',x:660,y:100,val:'—'}
 ],
 wires:[
  {from:4,to:5,port:'origin'},
  {from:1,to:5,port:'length'},
  {from:2,to:5,port:'height'},
  {from:3,to:5,port:'width'},
  {from:5,to:6,port:'in'}
 ]
}

// Normalize legacy array wires [a,b] to structured {from,to,port}
function normalizeGraph(g){
 const wires=(g.wires||[]).map(w=>{
  if(Array.isArray(w)){
   const target=g.nodes.find(n=>n.id===w[1])
   const ports=nodeCatalog[target?.type]?.inputs||['in']
   return {from:w[0],to:w[1],port:ports[0]||'in'}
  }
  return w
 })
 g.wires=wires
 return g
}

// True Topological-Sort Dynamic DAG Evaluator!
export function evaluateDynamoDAG(g,d,S){
 normalizeGraph(g)
 const nodeMap=new Map(g.nodes.map(n=>[n.id,n]))
 const inDeg=new Map(g.nodes.map(n=>[n.id,0]))
 const adj=new Map(g.nodes.map(n=>[n.id,[]]))
 for(const w of g.wires){
  if(!nodeMap.has(w.from)||!nodeMap.has(w.to))continue
  adj.get(w.from).push(w.to)
  inDeg.set(w.to,(inDeg.get(w.to)||0)+1)
 }
 const queue=[],order=[]
 for(const [id,deg] of inDeg)if(deg===0)queue.push(id)
 while(queue.length){
  const id=queue.shift();order.push(id)
  for(const nxt of adj.get(id)||[]){
   inDeg.set(nxt,inDeg.get(nxt)-1)
   if(inDeg.get(nxt)===0)queue.push(nxt)
  }
 }
 // Fallback for any remaining nodes
 for(const n of g.nodes)if(!order.includes(n.id))order.push(n.id)

 const outputs=new Map(),created=[]
 const parseNum=(v,def=0)=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:def}
 const inputVal=(nodeId,portName)=>{
  const wire=g.wires.find(w=>w.to===nodeId&&w.port===portName)
  return wire?outputs.get(wire.from):undefined
 }

 for(const id of order){
  const n=nodeMap.get(id);if(!n)continue
  const t=n.type
  if(t==='Number')outputs.set(id,parseNum(n.val,0))
  else if(t==='String')outputs.set(id,String(n.val||''))
  else if(t==='Range'){
   const parts=String(n.val||'-4, 2.5, 4').split(',').map(s=>parseNum(s.trim(),0))
   const start=inputVal(id,'start')??parts[0]??0
   const step=inputVal(id,'step')??parts[1]??2
   const count=Math.max(1,Math.min(30,Math.round(inputVal(id,'count')??parts[2]??4)))
   outputs.set(id,Array.from({length:count},(_,i)=>+(start+i*step).toFixed(3)))
  }else if(t==='Math.Add'||t==='Math.Multiply'){
   const a=inputVal(id,'a')??parseNum(n.val,0),b=inputVal(id,'b')??(t==='Math.Add'?0:1)
   const op=(x,y)=>t==='Math.Add'?x+y:x*y
   if(Array.isArray(a))outputs.set(id,a.map((x,i)=>op(x,Array.isArray(b)?b[i%b.length]:b)))
   else outputs.set(id,op(Number(a)||0,Number(b)||0))
  }else if(t==='Point.ByCoords'){
   const def=String(n.val||'0, 0').split(',').map(s=>parseNum(s.trim(),0))
   const vx=inputVal(id,'x')??def[0]??0,vz=inputVal(id,'z')??def[1]??0
   if(Array.isArray(vx)||Array.isArray(vz)){
    const xs=Array.isArray(vx)?vx:[vx],zs=Array.isArray(vz)?vz:[vz],m=Math.max(xs.length,zs.length)
    outputs.set(id,Array.from({length:m},(_,i)=>[xs[i%xs.length],zs[i%zs.length]]))
   }else outputs.set(id,[Number(vx)||0,Number(vz)||0])
  }else if(t==='Wall.ByCurve'){
   const orig=inputVal(id,'origin')??[-4,6]
   const L=Math.max(.5,parseNum(inputVal(id,'length'),8))
   const H=Math.max(.5,parseNum(inputVal(id,'height'),3.2))
   const W=Math.max(.05,parseNum(inputVal(id,'width'),.25))
   const pts=Array.isArray(orig?.[0])?orig:[orig]
   const ids=[]
   for(const p of pts){
    const e=add(d,make('wall',S.level,{a:[p[0],p[1]],b:[p[0]+L,p[1]],w:W,h:H,type:n.val||'Muro Dynamo',mat:'Hormigón'}))
    ids.push(e.id);created.push(e.id)
   }
   outputs.set(id,ids)
  }else if(t==='Column.ByPoint'){
   const pt=inputVal(id,'point')??String(n.val||'0, 6').split(',').map(s=>parseNum(s.trim(),0))
   const H=Math.max(.5,parseNum(inputVal(id,'height'),3.3))
   const W=Math.max(.12,parseNum(inputVal(id,'width'),.35))
   const pts=Array.isArray(pt?.[0])?pt:[pt]
   const ids=[]
   for(const p of pts){
    const e=add(d,make('column',S.level,{a:[p[0],p[1]],w:W,h:H,type:n.val||'Pilar Dynamo',mat:'Hormigón'}))
    ids.push(e.id);created.push(e.id)
   }
   outputs.set(id,ids)
  }else if(t==='Floor.ByRect'){
   const orig=inputVal(id,'origin')??[0,0]
   const W=Math.max(.5,parseNum(inputVal(id,'width'),6)),dep=Math.max(.5,parseNum(inputVal(id,'depth'),4))
   const p=Array.isArray(orig?.[0])?orig[0]:orig
   const e=add(d,make('floor',S.level,{a:[p[0],p[1]],b:[p[0]+W,p[1]+dep],h:.25,off:-.25,type:n.val||'Suelo Dynamo',mat:'Hormigón'}))
   created.push(e.id);outputs.set(id,[e.id])
  }else if(t==='Elements.ByCategory'){
   const cat=String(n.val||'wall').trim()
   outputs.set(id,d.items.filter(e=>e.k===cat).map(e=>e.id))
  }else if(t==='Watch'){
   const v=inputVal(id,'in')
   n.val=v==null?'Sin entrada':Array.isArray(v)?`[${v.length}] ${JSON.stringify(v).slice(0,38)}`:String(v)
   outputs.set(id,v)
  }
 }
 return {created,outputs}
}

export function dynamoCommand(k,d,S,{dialog,modal,transact,input,toast,choose,saveBlob,read}){
 if(k==='player'){
  const list=playerScripts
  dialog('Reproductor de Dynamo (Dynamo Player · GABI-Flow)',
   `<div class="band">Scripts paramétricos listos para ejecutar en un clic</div>
   <div class="list" style="max-height:310px">${list.map((sc,i)=>`<div style="border-bottom:1px solid var(--border);padding:8px">
    <div style="display:flex;justify-content:space-between;align-items:center">
     <div><b>${esc(sc.name)}</b><div class="muted" style="font-size:11px">${esc(sc.desc)}</div></div>
     <button type="button" class="standard" data-runscript="${i}">▶ Ejecutar</button>
    </div>
    <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">${sc.params.map(p=>`<label style="margin:0;gap:4px"><span>${esc(p.l)}</span><input data-sp="${i}_${p.k}" value="${esc(p.v)}" style="width:68px"></label>`).join('')}</div>
   </div>`).join('')}</div>`,
   null,'',680)
  modal.querySelectorAll('[data-runscript]').forEach(btn=>{
   btn.onclick=()=>{
    const idx=+btn.dataset.runscript,sc=list[idx],vals={}
    for(const p of sc.params)vals[p.k]=modal.querySelector(`[data-sp="${idx}_${p.k}"]`).value
    let res
    transact(()=>{res=sc.run(d,S,vals)},'Dynamo Player: '+sc.name)
    if(res?.ids?.length)choose(res.ids)
    toast(res?.msg||'Script ejecutado.')
    modal.close()
   }
  })
  return true
 }
 if(k==='dynamo'){
  d.dynamoGraph=normalizeGraph(d.dynamoGraph||structuredClone(defaultGraph))
  const g=d.dynamoGraph
  let wireSource=null
  dialog('GABI-Flow · Programación visual nodal DAG (Dynamo 4.2)',
   `<div style="display:flex;gap:5px;margin-bottom:5px;align-items:center;flex-wrap:wrap">
    <input id="dynName" value="${esc(g.name)}" style="width:170px">
    <select id="dynNodeKind" style="width:155px">${Object.keys(nodeCatalog).map(t=>`<option>${t}</option>`).join('')}</select>
    <button type="button" class="standard" id="dynAddNode">+ Nodo</button>
    <button type="button" class="standard" id="dynReset">Reset</button>
    <button type="button" class="standard" id="dynExport">Guardar .dyn</button>
    <button type="button" class="standard" id="dynImport">Cargar .dyn</button>
    <span id="dynOut" class="muted" style="margin-left:auto;font-size:11px">Clic en puerto azul → verde para cablear · Clic en cable para borrar</span>
   </div>
   <div style="display:flex;gap:5px;margin-bottom:6px;align-items:center;background:var(--band);padding:4px 6px;border-radius:3px">
    <b style="font-size:11px;color:#1971c2">✨ Asistente Dynamo (2027.3):</b>
    <input id="dynAiPrompt" placeholder="Ej.: crea 5 pilares en fila cada 3 m  |  muro de 10 m altura 3,5 m  |  forjado de 8x6 m" style="flex:1;font-size:11.5px">
    <button type="button" class="standard" id="dynAiBuild">Generar grafo IA</button>
   </div>
   <div id="dynStage" style="position:relative;height:330px;background:#1e242c;border:1px solid var(--border);overflow:hidden;background-image:radial-gradient(#3b4656 1px,transparent 1px);background-size:18px 18px">
    <svg id="dynWires" style="position:absolute;inset:0;width:100%;height:100%"></svg>
    <div id="dynNodes" style="position:absolute;inset:0;pointer-events:none"></div>
   </div>`,
   ()=>{
    g.name=modal.querySelector('#dynName').value.trim()||g.name
    let res={created:[]}
    transact(()=>{res=evaluateDynamoDAG(g,d,S)},'GABI-Flow DAG: '+g.name)
    if(res.created.length)choose(res.created)
    toast(`GABI-Flow DAG ejecutado: ${res.created.length} elemento(s) generados dinámicamente.`)
   },'▶ Ejecutar grafo DAG',920)
  const nodesDiv=modal.querySelector('#dynNodes'),wiresSvg=modal.querySelector('#dynWires'),outSpan=modal.querySelector('#dynOut')
  const drawWires=()=>{
   wiresSvg.innerHTML=g.wires.map((w,wi)=>{
    const a=g.nodes.find(n=>n.id===w.from),b=g.nodes.find(n=>n.id===w.to)
    if(!a||!b)return ''
    const pIdx=Math.max(0,(nodeCatalog[b.type]?.inputs||['in']).indexOf(w.port))
    const x1=a.x+164,y1=a.y+28,x2=b.x,y2=b.y+30+pIdx*16,mx=(x1+x2)/2
    return `<path data-delwire="${wi}" d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" stroke="#66b3ff" stroke-width="2.4" fill="none" style="cursor:pointer"><title>Clic para eliminar cable (${a.title} → ${b.title}.${w.port})</title></path>`
   }).join('')
   wiresSvg.querySelectorAll('[data-delwire]').forEach(p=>p.onclick=()=>{g.wires.splice(+p.dataset.delwire,1);drawWires()})
  }
  const renderNodes=()=>{
   nodesDiv.innerHTML=g.nodes.map(n=>{
    const meta=nodeCatalog[n.type]||{color:'#495057',inputs:[]}
    const inPorts=meta.inputs.map(pn=>`<div style="display:flex;align-items:center;gap:4px;height:16px;font-size:10px;color:#cbd5e1"><span data-inport="${n.id}:${pn}" style="width:9px;height:9px;border-radius:50%;background:#40c057;border:1px solid #fff;display:inline-block;cursor:pointer;margin-left:-9px" title="Conectar entrada ${pn}"></span>${pn}</div>`).join('')
    return `<div class="dynNode" data-nid="${n.id}" style="position:absolute;left:${n.x}px;top:${n.y}px;width:164px;background:#2b3340;color:#f1f3f5;border:1px solid ${wireSource===n.id?'#ffd43b':'#5c6f88'};border-radius:4px;box-shadow:0 3px 10px #0006;pointer-events:auto">
     <div class="dynHead" style="background:${meta.color};padding:3px 7px;font-weight:600;font-size:10.5px;cursor:move;display:flex;justify-content:space-between;align-items:center">
      <span>${esc(n.title)}</span>
      <span style="display:flex;gap:4px;align-items:center"><span data-outport="${n.id}" title="Salida (clic para cablear)" style="width:9px;height:9px;border-radius:50%;background:#339af0;border:1px solid #fff;display:inline-block;cursor:pointer"></span><span data-delnode="${n.id}" style="cursor:pointer;opacity:.8">×</span></span>
     </div>
     <div style="padding:4px 6px">
      ${inPorts}
      <input data-nval="${n.id}" value="${esc(n.val)}" style="width:100%;margin-top:3px;background:#1b212a;color:#fff;border:1px solid #4d5d73;font-size:10.5px;padding:2px 4px">
     </div>
    </div>`
   }).join('')
   nodesDiv.querySelectorAll('[data-nval]').forEach(inp=>inp.oninput=()=>{const nd=g.nodes.find(x=>x.id===+inp.dataset.nval);if(nd)nd.val=inp.value})
   nodesDiv.querySelectorAll('[data-delnode]').forEach(btn=>btn.onclick=ev=>{
    ev.stopPropagation();const nid=+btn.dataset.delnode
    g.nodes=g.nodes.filter(x=>x.id!==nid);g.wires=g.wires.filter(w=>w.from!==nid&&w.to!==nid);renderNodes()
   })
   nodesDiv.querySelectorAll('[data-outport]').forEach(p=>p.onclick=ev=>{
    ev.stopPropagation();wireSource=+p.dataset.outport
    outSpan.textContent=`Cableando desde nodo #${wireSource}: haz clic en un puerto verde de destino…`
    renderNodes()
   })
   nodesDiv.querySelectorAll('[data-inport]').forEach(p=>p.onclick=ev=>{
    ev.stopPropagation()
    if(!wireSource)return
    const [toStr,port]=p.dataset.inport.split(':'),to=+toStr
    if(wireSource===to)return
    g.wires=g.wires.filter(w=>!(w.to===to&&w.port===port))
    g.wires.push({from:wireSource,to,port})
    wireSource=null;outSpan.textContent='Cable conectado.'
    renderNodes()
   })
   nodesDiv.querySelectorAll('.dynNode').forEach(el=>{
    const head=el.querySelector('.dynHead'),nd=g.nodes.find(x=>x.id===+el.dataset.nid)
    head.onpointerdown=ev=>{
     if(ev.target.dataset.outport||ev.target.dataset.delnode)return
     ev.preventDefault();head.setPointerCapture(ev.pointerId)
     const sx=ev.clientX-nd.x,sy=ev.clientY-nd.y
     head.onpointermove=mv=>{nd.x=Math.max(6,Math.min(720,mv.clientX-sx));nd.y=Math.max(6,Math.min(265,mv.clientY-sy));el.style.left=nd.x+'px';el.style.top=nd.y+'px';drawWires()}
     head.onpointerup=()=>{head.onpointermove=null}
    }
   })
   drawWires()
  }
  modal.querySelector('#dynAddNode').onclick=()=>{
   const type=modal.querySelector('#dynNodeKind').value,meta=nodeCatalog[type]
   const id=(g.nodes.reduce((m,n)=>Math.max(m,n.id),0))+1
   g.nodes.push({id,type,title:type,x:30+((id*47)%540),y:30+((id*31)%210),val:meta.defVal})
   renderNodes()
  }
  modal.querySelector('#dynReset').onclick=()=>{const fresh=structuredClone(defaultGraph);g.name=fresh.name;g.nodes=fresh.nodes;g.wires=fresh.wires;modal.querySelector('#dynName').value=g.name;renderNodes()}
  modal.querySelector('#dynAiBuild').onclick=()=>{
   const q=(modal.querySelector('#dynAiPrompt').value||'').toLowerCase().trim()
   if(!q)return toast('Describe qué grafo quieres generar (ej. "crea 5 pilares en fila cada 3 m").')
   const nums=(q.match(/\d+(?:[.,]\d+)?/g)||[]).map(s=>Number(s.replace(',','.')))
   if(/pilar|column/.test(q)){
    const count=Math.max(2,Math.min(16,Math.round(nums[0]||5))),step=nums[1]||3
    const start=-(count-1)*step/2
    g.name=`[IA] Fila de ${count} pilares`
    g.nodes=[
     {id:1,type:'Range',title:'Rango X (m)',x:18,y:26,val:`${start.toFixed(1)}, ${step}, ${count}`},
     {id:2,type:'Number',title:'Coordenada Z (m)',x:18,y:126,val:'7'},
     {id:3,type:'Number',title:'Altura (m)',x:18,y:210,val:'3.3'},
     {id:4,type:'Point.ByCoords',title:'Puntos base',x:230,y:50,val:'0, 7'},
     {id:5,type:'Column.ByPoint',title:'Column.ByPoint',x:450,y:85,val:'Pilar Dynamo IA'},
     {id:6,type:'Watch',title:'Watch (IDs)',x:670,y:105,val:'—'}
    ]
    g.wires=[{from:1,to:4,port:'x'},{from:2,to:4,port:'z'},{from:4,to:5,port:'point'},{from:3,to:5,port:'height'},{from:5,to:6,port:'in'}]
   }else if(/forjado|suelo|floor|losa/.test(q)){
    const W=nums[0]||8,D=nums[1]||6
    g.name=`[IA] Suelo ${W}×${D} m`
    g.nodes=[
     {id:1,type:'Point.ByCoords',title:'Origen',x:22,y:34,val:`${(-W/2).toFixed(1)}, ${(-D/2).toFixed(1)}`},
     {id:2,type:'Number',title:'Anchura (m)',x:22,y:120,val:String(W)},
     {id:3,type:'Number',title:'Fondo (m)',x:22,y:202,val:String(D)},
     {id:4,type:'Floor.ByRect',title:'Floor.ByRect',x:270,y:90,val:'Suelo Dynamo IA'},
     {id:5,type:'Watch',title:'Watch (ID)',x:520,y:110,val:'—'}
    ]
    g.wires=[{from:1,to:4,port:'origin'},{from:2,to:4,port:'width'},{from:3,to:4,port:'depth'},{from:4,to:5,port:'in'}]
   }else{
    const L=nums[0]||10,H=nums[1]||3.5,W=nums[2]||.25
    g.name=`[IA] Muro ${L} m`
    g.nodes=[
     {id:1,type:'Number',title:'Longitud (m)',x:18,y:24,val:String(L)},
     {id:2,type:'Number',title:'Altura (m)',x:18,y:106,val:String(H)},
     {id:3,type:'Number',title:'Espesor (m)',x:18,y:188,val:String(W)},
     {id:4,type:'Point.ByCoords',title:'Origen',x:210,y:34,val:`${(-L/2).toFixed(1)}, 7`},
     {id:5,type:'Wall.ByCurve',title:'Wall.ByCurve',x:430,y:76,val:'Muro Dynamo'},
     {id:6,type:'Watch',title:'Watch (ID)',x:660,y:100,val:'—'}
    ]
    g.wires=[{from:4,to:5,port:'origin'},{from:1,to:5,port:'length'},{from:2,to:5,port:'height'},{from:3,to:5,port:'width'},{from:5,to:6,port:'in'}]
   }
   modal.querySelector('#dynName').value=g.name
   outSpan.textContent='Grafo DAG generado por Dynamo Assistant (2027.3). Pulsa ▶ Ejecutar grafo DAG.'
   renderNodes()
  }
  modal.querySelector('#dynExport').onclick=()=>saveBlob(JSON.stringify(g,null,2),(g.name||'grafo')+'.dyn','application/json')
  modal.querySelector('#dynImport').onclick=()=>read('.dyn,.json',raw=>{
   const parsed=normalizeGraph(JSON.parse(raw))
   if(!Array.isArray(parsed.nodes))throw Error('Archivo .dyn no válido.')
   g.name=parsed.name||'Grafo importado';g.nodes=parsed.nodes;g.wires=parsed.wires||[]
   modal.querySelector('#dynName').value=g.name;renderNodes();toast('Grafo .dyn cargado.')
  })
  renderNodes()
  return true
 }
 return false
}
