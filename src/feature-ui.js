import {get} from './model.js'
import {newSite,planFeature} from './feature-model.js'
import {esc} from './plan.js'
const lines=pts=>pts.map(p=>p.join(', ')).join('\n')
const parse=(txt,n)=>{
 if(!txt.trim())return []
 const data=txt.trim().split(/\r?\n/).map(s=>s.trim().split(/[,;\s]+/).map(Number))
 if(data.some(r=>r.length!==n||!r.every(Number.isFinite)))throw Error('Indica '+n+' coordenadas por fila con el punto como separador decimal.')
 return data
}
const fmt=x=>x.toLocaleString('es-ES',{maximumFractionDigits:5})
const names={pitch:'Cubierta multipendiente y huecos',stack:'Muro apilado',surface:'Modificar subelementos',grade:'Nivelar y compensar',excavate:'Excavar',cut:'Cortar',join:'Fusionar',intersect:'Intersección',switch:'Diferencia inversa',fillet:'Redondear',chamfer:'Chaflán',sweep:'Barrido',loft:'Transición recta',blend:'Transición suave'}
const options=(els,id)=>els.map(e=>'<option value="'+e.id+'" '+(id===e.id?'selected':'')+'>#'+e.id+' · '+esc(e.type)+'</option>').join('')
export function featureDialog(ctx,initial='surface',target){
 const {d,doc,S,modal,dialog,saveBlob,transact,choose,switchView}=ctx
 const elements=d.items.filter(e=>['wall','site','roof','floor','ceiling','beam','mass'].includes(e.k)&&e.b)
 const active=target||elements.find(e=>S.ids.includes(e.id))||elements.find(e=>e.k==='site')
 dialog('Modelado sólido · Open CASCADE',`<label><span>Elemento</span><select id="ftHost" style="width:330px"><option value="0">Nuevo toposólido · ${esc(d.levels[S.level].name)}</option>${options(elements,active?.id)}</select></label>
 <label><span>Operación</span><select id="ftOp" style="width:330px">${Object.entries(names).map(([v,l])=>' <option value="'+v+'" '+(v===initial?'selected':'')+'>'+l+'</option>').join('')}</select></label>
 <div id="ftFields"></div><div class="band">Comprobación de geometría · m, m², m³</div>
 <div style="display:grid;grid-template-columns:1fr 240px;gap:12px;min-height:110px;margin:6px 0"><div id="ftState" style="white-space:pre-line;line-height:1.75" role="status"></div><div id="hlrPlot"></div></div>
 <div class="row"><button id="ftCalc" type="button" class="standard">Calcular sólido</button><button type="button" class="standard" id="ftStep" disabled>STEP</button><button type="button" class="standard" id="ftSvg" disabled>Alzado SVG</button></div>`,()=>{
  if(!result)throw Error('Calcula el sólido antes de aplicarlo.')
  let e
  if(!transact(()=>{e=result.apply(doc())},'OCCT · '+names[op.value]))return false
  switchView('three');choose([e.id])
 },'Aplicar al modelo',635)
 const el=q=>modal.querySelector(q),host=el('#ftHost'),op=el('#ftOp'),fields=el('#ftFields'),state=el('#ftState'),plot=el('#hlrPlot'),apply=el('.primary'),calc=el('#ftCalc'),step=el('#ftStep'),svg=el('#ftSvg')
 let result,url,version=0
 function clear(){
  result=null;version++
  if(url){URL.revokeObjectURL(url);url=null}
  plot.replaceChildren();calc.disabled=false;step.disabled=svg.disabled=apply.disabled=true
  state.textContent='Calcula y revisa el resultado antes de aplicarlo.'
 }
 function setup(){
  clear()
  const e=get(d,+host.value)
  if(!e)op.value='surface'
  const k=op.value
  if(k==='pitch'){
   const prev=e.occt?.recipe?.op==='pitch'?e.occt.recipe:null
   const values=prev?.percent||Array(e.poly?.length||4).fill(30)
   fields.innerHTML=`<div class="band">Pendientes por borde · %</div><input id="ftFall" aria-label="Pendientes por borde" style="width:100%" value="${esc(values.join(', '))}"><p>${e.poly?.length?'En orden de los lados del boceto.':'En orden superior, derecho, inferior e izquierdo en planta.'} Usa 0 para un hastial.</p><div class="band">Huecos de buhardilla · recorte vertical</div><textarea id="ftDormers" aria-label="Huecos" rows="5" style="width:100%;font-family:Consolas">${esc((prev?.holes||[]).map(lines).join('\n\n'))}</textarea><p>Una pareja X, Z por línea, en metros respecto al centro de la cubierta. Separa los huecos con una línea vacía.</p>`
  }else if(k==='stack'){
   const bands=e.occt?.recipe?.bands||[[+(e.h/3).toFixed(5),+(e.w*1.5).toFixed(5),0],[+(e.h-e.h/3).toFixed(5),e.w,0]]
   fields.innerHTML=`<div class="band">Tramos de abajo arriba · altura, espesor, desfase en metros</div><textarea id="ftBands" aria-label="Tramos de muro" rows="5" style="width:100%;font-family:Consolas">${esc(lines(bands))}</textarea><p>La suma debe ser ${fmt(e.h)} m. Los huecos alojados se recortan en todos los tramos.</p>`
  }else if(k==='surface'){
   const [x,z]=e?.a||[0,0],[u,v]=e?.b||[10,8],y=e?+(e.off+e.h).toFixed(5):0
   const pts=e?.topoPoints||[[x,z,y],[u,z,y],[u,v,y],[x,v,y],[(x+u)/2,(z+v)/2,+(y+(e?.k==='site'||!e?0.45:-.05)).toFixed(5)]]
   fields.innerHTML=`<div class="band">Vértices y sumideros · X, Z de planta, cota relativa al nivel</div><textarea aria-label="Puntos XYZ" id="ftPts" rows="7" style="width:100%;font-family:Consolas">${esc(lines(pts))}</textarea><p>El borde sigue la envolvente convexa. Usa punto decimal y una fila por punto.</p>`
  }else if(['grade','excavate'].includes(k)){
   fields.innerHTML=`<label><span>Cota final respecto al nivel (m)</span><input id="ftHeight" type="number" step="any" value="0"></label><div class="band">Contorno convexo · pares X, Z en metros</div><textarea aria-label="Límites de la plataforma" id="ftRing" rows="4" style="width:100%;font-family:Consolas"></textarea><label><input id="ftAll" type="checkbox"> Aplicar a toda la parcela</label><label><input id="ftReset" type="checkbox"> Sustituir plataformas anteriores</label>`
  }else if(['fillet','chamfer'].includes(k)){
   fields.innerHTML=`<label><span>Distancia (m)</span><input id="ftRadius" type="number" step=".001" value=".02"></label><label><span>Aristas paralelas a</span><select id="ftAxis"><option value="Z">Vertical</option><option value="X">Eje longitudinal</option><option value="Y">Eje transversal</option></select></label>`
  }else if(['loft','sweep','blend'].includes(k)){
   fields.innerHTML=`<div class="band">${k==='sweep'?'Sección y recorrido':'Secciones sucesivas'} · X, Z, altura locales desde el centro de la base</div><textarea id="ftProfiles" rows="8" style="width:100%;font-family:Consolas" aria-label="Perfiles"></textarea><p>Separa los grupos con una línea vacía. Usa una terna por fila.</p><label><input id="ftVoid" type="checkbox"> Vacío · restar al anfitrión</label>`
  }else fields.innerHTML=`<label><span>Segundo elemento</span><select id="ftOther" style="width:330px">${options(elements.filter(a=>a!==e),S.ids.find(i=>i!==e?.id))}</select></label><p>Se usa una copia de la geometría del segundo elemento. El original se conserva en el proyecto.</p>`
 }
 setup();host.onchange=op.onchange=setup;fields.oninput=clear
 modal.addEventListener('close',clear,{once:true})
 calc.onclick=async()=>{
  clear()
  const ver=version
  calc.disabled=true;state.textContent='Calculando geometría y alzado…'
  try{
   let e=get(d,+host.value)
   const k=op.value,p={op:k,files:true}
   if(k==='pitch'){
    p.percent=parse(el('#ftFall').value,e.poly?.length||4)[0]
    const holes=el('#ftDormers').value.trim()
    p.holes=holes?holes.split(/\r?\n\s*\r?\n/).map(s=>parse(s,2)):[]
   }else if(k==='stack'){
    p.bands=parse(el('#ftBands').value,3)
   }else if(k==='surface'){
    p.points=parse(el('#ftPts').value,3)
    if(!e)e=newSite(p.points,S.level)
   }else if(['grade','excavate'].includes(k)){
    if(e?.k!=='site')throw Error('Selecciona un toposólido.')
    const ring=parse(el('#ftRing').value,2),whole=el('#ftAll').checked
    if(!whole&&!ring.length)throw Error('Indica el perímetro o selecciona toda la parcela.')
    p.op='surface';p.reset=el('#ftReset').checked
    p.grade={elevation:el('#ftHeight').valueAsNumber,mode:k,footprint:whole?undefined:ring}
   }else if(['fillet','chamfer'].includes(k)){
    p.radius=el('#ftRadius').valueAsNumber;p.axis=el('#ftAxis').value
   }else if(['loft','sweep','blend'].includes(k)){
    const parts=el('#ftProfiles').value.trim().split(/\r?\n\s*\r?\n/).map(v=>parse(v,3))
    if(parts.length<2||parts.some((r,i)=>r.length<(k==='sweep'&&i===1?2:3)))throw Error('Faltan vértices o secciones.')
    p.void=el('#ftVoid').checked
    if(k==='sweep')[p.section,p.path]=parts
    else p.sections=parts
   }else p.toolId=Number(el('#ftOther').value)
   const data=await planFeature(d,e,p)
   if(version!==ver||!modal.open||!calc.isConnected)return
   result=data
   const {occt:m,earthwork:a}=data.patch
   state.textContent='Volumen final   '+fmt(m.volume)+' m³'+(m.surface?'\nSuperficie neta   '+fmt(m.surface)+' m²':'')+(m.area?'\nProyección   '+fmt(m.area)+' m²     ·     '+(m.facets?m.facets.length+' faldones':m.trianglesTIN+' triángulos'):'')+(a?'\nDesmonte   '+fmt(a.cut)+' m³\nTerraplén   '+fmt(a.fill)+' m³\nNeto (aporte − retirada)   '+fmt(a.net)+' m³':'')
   url=URL.createObjectURL(new Blob([data.svg],{type:'image/svg+xml'}))
   const img=new Image();img.src=url;img.alt='Alzado del resultado OCCT';img.style='width:235px;height:120px;object-fit:contain';plot.replaceChildren(img)
   step.disabled=svg.disabled=apply.disabled=false
  }catch(err){if(version===ver)state.textContent=err.message}
  finally{if(version===ver)calc.disabled=false}
 }
 step.onclick=()=>saveBlob(result.step,'Sólido-'+host.value+'.step','application/step')
 svg.onclick=()=>saveBlob(result.svg,'Alzado-'+host.value+'.svg','image/svg+xml')
}
