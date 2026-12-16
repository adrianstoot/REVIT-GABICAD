// Full Revit 2027 Material Browser: Identity, Graphics, Appearance PBR, Physical, Thermal, Carbon Assets (2027) & 18-category AEC Library.
import {esc,num} from './plan.js'
import {embodiedCarbonFactors} from './analyze.js'

export const aecLibrary={
 'Techos':[['Placa yeso acústica','#f1f1ed',210,0.22,850]],
 'Cerámica':[['Gres porcelánico gris','#a9acb0',520,1.3,2300]],
 'Hormigón':[['Hormigón HA-25 in situ','#c3c2bb',320,1.65,2400],['Hormigón visto arquitectónico','#b8b9b4',340,1.65,2450]],
 'Tela':[['Moqueta técnica gris','#787d85',420,0.06,350]],
 'Suelos':[['Tarima roble natural','#b48150',-450,0.16,720]],
 'Gas':[['Cámara de aire 40 mm','#e8f4fb',0,0.025,1.2]],
 'Vidrio':[['Vidrio doble bajo emisivo','#77b3ce',3500,0.96,2500]],
 'Aislamiento':[['Lana mineral 80 mm','#efd57d',95,0.035,45],['XPS extruido','#7ec8e3',180,0.034,35]],
 'Líquido':[['Agua piscina / depósito','#66c7da',0,0.6,1000]],
 'Albañilería':[['Fábrica ladrillo cara vista','#ac624d',420,0.68,1800]],
 'Metal':[['Acero estructural S275','#8d98a1',14500,50,7850],['Aluminio anodizado','#78858c',18000,160,2700],['Cobre tubería','#c25d3d',28000,380,8960],['Acero corten','#9b4d2b',15000,45,7850]],
 'Varios':[['Caucho EPDM impermeabilización','#363b40',2800,0.17,1150]],
 'Pintura':[['Pintura plástica blanca mate','#faf9f5',240,0.18,1300]],
 'Yeso':[['Enlucido de yeso interior','#f5f4ef',230,0.4,1100]],
 'Plástico':[['Policarbonato celular','#c8e2ee',3200,0.2,1200]],
 'Piedra':[['Piedra caliza apomazada','#cabdaf',180,1.4,2250],['Granito flameado','#8e8d8a',210,2.8,2650]],
 'Baldosa':[['Baldosa terrazo exterior','#e0d3bd',260,1.2,2150]],
 'Madera':[['Madera contralaminada CLT','#cfa36e',-480,0.13,480],['Cedro rojo revestimiento','#b77344',-460,0.12,420]]
}

export const proceduralMaps=['Ninguno','Imagen','Cuadros (Checker)','Degradado','Mármol','Ruido','Moteado','Azulejos','Ondas','Madera']

function metaFor(d,name){
 d.materialMeta??={}
 if(!d.materialMeta[name]){
  d.materialMeta[name]={
   desc:name,cls:'Genérico',manufacturer:'',model:'',cost:'',keynote:'',mark:'',
   transparency:name==='Vidrio'?65:0,surfPat:'Ninguno',cutPat:'Diagonal 45°',
   shader:name==='Vidrio'?'Vidrio':name==='Acero'||name==='Aluminio'?'Metal':'Genérico',
   roughness:name==='Vidrio'?5:name==='Acero'?25:65,reflectivity:name==='Vidrio'?40:10,map:'Ninguno',
   young:name==='Acero'?210000:name==='Hormigón'?30000:12000,poisson:0.25,density:name==='Acero'?7850:2200,yieldStr:name==='Acero'?275:25,
   lambda:name==='Aislamiento'?0.035:name==='Hormigón'?1.65:0.8,specHeat:1000,
   carbon:embodiedCarbonFactors[name]??220,epd:'Genérica A1–A3 (Revit 2027)'
  }
 }
 return d.materialMeta[name]
}

export function openMaterialBrowser(d,S,target,{dialog,modal,transact,toast,draft,selected}){
 let current=target?.mat||S.paint||Object.keys(d.colors)[0]
 let tab='Identidad',libCat='Hormigón',search=''
 dialog('Explorador de materiales — GABI 2027',
  `<div class="matBrowser">
   <div class="matLeft">
    <div style="display:flex;gap:4px;margin-bottom:4px"><input id="matSearch" placeholder="Buscar material…" style="flex:1"><button type="button" class="standard" id="matNew">+ Nuevo</button><button type="button" class="standard" id="matDup">Duplicar</button></div>
    <div class="band">Materiales del proyecto</div>
    <div id="matList" class="list" style="height:175px"></div>
    <div class="band" style="margin-top:6px">Biblioteca Materiales AEC (18 categorías)</div>
    <div style="display:grid;grid-template-columns:125px 1fr;gap:4px;height:132px">
     <div id="libCats" class="list" style="max-height:132px"></div>
     <div id="libItems" class="list" style="max-height:132px"></div>
    </div>
   </div>
   <div class="matRight">
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:6px">
     <svg id="matSphere" width="68" height="68" viewBox="0 0 68 68" style="border:1px solid var(--border);background:#fff;flex:none"></svg>
     <div style="flex:1"><b id="matTitle" style="font-size:14px"></b><div class="muted" id="matSub"></div><label style="margin:3px 0"><input type="checkbox" name="assign" ${target?'checked':''}> Aplicar a la selección actual</label></div>
    </div>
    <div id="matTabs" class="vgTabs">
     ${['Identidad','Gráficos','Aspecto','Físico','Térmico','Carbono 2027'].map(t=>`<button type="button" class="standard" data-mtab="${t}">${t}</button>`).join('')}
    </div>
    <div id="matPane" style="height:245px;overflow:auto;padding-right:4px"></div>
   </div>
  </div>`,
  v=>{
   S.paint=current
   return transact(()=>{
    if(v.assign)for(const e of draft?[draft]:selected())if(!e.pin)e.mat=current
   })
  },'Aceptar',930)
 const $=s=>modal.querySelector(s)
 const drawSphere=(hex,m)=>{
  const op=Math.max(.18,1-(m.transparency||0)/100)
  $('#matSphere').innerHTML=`<defs><radialGradient id="msG" cx="35%" cy="32%" r="65%"><stop offset="0%" stop-color="#ffffff" stop-opacity=".75"/><stop offset="55%" stop-color="${esc(hex)}" stop-opacity="${op}"/><stop offset="100%" stop-color="#1a1f24" stop-opacity="${Math.min(1,op+.15)}"/></radialGradient></defs><rect width="68" height="68" fill="#f0f2f4"/><circle cx="34" cy="34" r="26" fill="url(#msG)" stroke="#88929b"/>`
 }
 const renderPane=()=>{
  const m=metaFor(d,current),hex=d.colors[current]||'#bbbbbb'
  $('#matTitle').textContent=current
  $('#matSub').textContent=`${m.cls} · λ=${m.lambda} W/mK · Carbono: ${m.carbon} kgCO₂e/m³`
  drawSphere(hex,m)
  modal.querySelectorAll('[data-mtab]').forEach(b=>b.classList.toggle('active',b.dataset.mtab===tab))
  const row=(lbl,k,type='text',opts)=>`<label><span>${lbl}</span>${opts?`<select data-mk="${k}">${opts.map(o=>`<option ${o===m[k]?'selected':''}>${esc(o)}</option>`).join('')}</select>`:`<input type="${type}" data-mk="${k}" value="${esc(m[k]??'')}">`}</label>`
  let html=''
  if(tab==='Identidad')html=row('Descripción','desc')+row('Clase','cls','text',Object.keys(aecLibrary))+row('Fabricante','manufacturer')+row('Modelo','model')+row('Coste (€/m³)','cost')+row('Nota clave','keynote')+row('Marca','mark')
  else if(tab==='Gráficos')html=`<label><span>Color de sombreado</span><input type="color" id="matColorPick" value="${esc(hex)}"></label>`+row('Transparencia (0–100%)','transparency','number')+row('Patrón de superficie','surfPat','text',['Ninguno','Diagonal 45°','Cuadrícula','Ladrillo','Madera'])+row('Patrón de corte','cutPat','text',['Ninguno','Diagonal 45°','Hormigón','Aislamiento','Sólido'])
  else if(tab==='Aspecto')html=row('Tipo de sombreador PBR','shader','text',['Genérico','Metal','Vidrio','Madera','Hormigón','Cerámica','Albañilería','Pintura'])+row('Rugosidad (0–100)','roughness','number')+row('Reflectividad (0–100)','reflectivity','number')+row('Mapa procedural','map','text',proceduralMaps)
  else if(tab==='Físico')html=row('Módulo de Young E (MPa)','young','number')+row('Coeficiente de Poisson ν','poisson','number')+row('Densidad (kg/m³)','density','number')+row('Resistencia característica (MPa)','yieldStr','number')
  else if(tab==='Térmico')html=row('Conductividad térmica λ (W/m·K)','lambda','number')+row('Calor específico (J/kg·K)','specHeat','number')+row('Densidad térmica (kg/m³)','density','number')
  else html=row('Carbono embebido A1–A3 (kgCO₂e/m³)','carbon','number')+row('Declaración ambiental (EPD)','epd')+'<p class="muted">Revit 2027: los activos de carbono de cada material alimentan automáticamente la Simulación de Carbono Embebido y las tablas de cómputo.</p>'
  $('#matPane').innerHTML=html
  $('#matPane').querySelectorAll('[data-mk]').forEach(inp=>inp.oninput=()=>{
   const k=inp.dataset.mk
   m[k]=inp.type==='number'?Number(inp.value):inp.value
   drawSphere(d.colors[current]||'#bbb',m)
   $('#matSub').textContent=`${m.cls} · λ=${m.lambda} W/mK · Carbono: ${m.carbon} kgCO₂e/m³`
  })
  const pick=$('#matColorPick')
  if(pick)pick.oninput=()=>{d.colors[current]=pick.value;drawSphere(pick.value,m);renderList()}
 }
 const renderList=()=>{
  const q=search.toLowerCase()
  $('#matList').innerHTML=Object.entries(d.colors).filter(([n])=>!q||n.toLowerCase().includes(q)).map(([n,c])=>`<button type="button" data-mname="${esc(n)}" style="display:flex;width:100%;justify-content:flex-start;gap:7px;padding:4px 6px;border-bottom:1px solid var(--line)" class="${n===current?'focused':''}"><i style="width:14px;height:14px;background:${esc(c)};border:1px solid #666;display:inline-block;flex:none"></i><span>${esc(n)}</span></button>`).join('')
  $('#matList').querySelectorAll('[data-mname]').forEach(b=>b.onclick=()=>{current=b.dataset.mname;renderList();renderPane()})
 }
 const renderLib=()=>{
  $('#libCats').innerHTML=Object.keys(aecLibrary).map(c=>`<button type="button" data-lcat="${esc(c)}" style="display:block;width:100%;text-align:left;padding:3px 5px" class="${c===libCat?'focused':''}">${esc(c)}</button>`).join('')
  $('#libCats').querySelectorAll('[data-lcat]').forEach(b=>b.onclick=()=>{libCat=b.dataset.lcat;renderLib()})
  $('#libItems').innerHTML=(aecLibrary[libCat]||[]).map(([name,hex,carb,lam,dens],i)=>`<div style="display:flex;align-items:center;gap:5px;padding:3px 5px;border-bottom:1px solid var(--line)"><i style="width:12px;height:12px;background:${hex};border:1px solid #555;flex:none"></i><span style="flex:1;overflow:hidden;text-overflow:ellipsis">${esc(name)}</span><button type="button" class="standard" style="min-width:24px;padding:0 5px" title="Añadir al proyecto" data-addlib="${i}">↑</button></div>`).join('')
  $('#libItems').querySelectorAll('[data-addlib]').forEach(b=>b.onclick=()=>{
   const [name,hex,carbon,lambda,density]=aecLibrary[libCat][+b.dataset.addlib]
   d.colors[name]=hex
   Object.assign(metaFor(d,name),{cls:libCat,carbon,lambda,density})
   current=name;renderList();renderPane();toast(`Material «${name}» añadido desde Biblioteca AEC.`)
  })
 }
 $('#matSearch').oninput=e=>{search=e.target.value;renderList()}
 $('#matNew').onclick=()=>{const nm='Material '+(Object.keys(d.colors).length+1);d.colors[nm]='#b5bcc4';metaFor(d,nm);current=nm;renderList();renderPane()}
 $('#matDup').onclick=()=>{const nm=current+' (Copia)';d.colors[nm]=d.colors[current];d.materialMeta[nm]=structuredClone(metaFor(d,current));current=nm;renderList();renderPane()}
 modal.querySelectorAll('[data-mtab]').forEach(b=>b.onclick=()=>{tab=b.dataset.mtab;renderPane()})
 renderList();renderLib();renderPane()
}
