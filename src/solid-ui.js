import {featureDialog} from './feature-ui.js'
import {calculateProfile} from './occt-kernel.js'
import {len} from './model.js'
import {esc} from './plan.js'
import {wallKey} from './solid-data.js'
export function solidDialog(ctx){
 const {d,doc,S,modal,dialog,saveBlob,transact,toast,choose,switchView}=ctx
 const active=d.items.find(e=>e.id===S.ids[0])
 if(active&&['site','floor','roof','beam','mass'].includes(active.k))return featureDialog(ctx,active.occt?.recipe?.op==='pitch'?'pitch':['beam','mass'].includes(active.k)?'fillet':'surface',active)
 const walls=d.items.filter(e=>e.k==='wall'&&!e.pin&&!e.curve&&!e.faceShell&&!e.slantedDeg&&!e.bars&&!e.cutBy?.length)
 if(!walls.length)return featureDialog(ctx)
 dialog('Editar perfil de muro · Open CASCADE',`<div class="row"><button id="ftGeneral" type="button" class="standard">Operaciones de sólido…</button><button id="ftEarth" type="button" class="standard">Terreno y excavación…</button></div><label><span>Muro recto</span><select name="host">${walls.map(e=>`<option value="${e.id}" ${S.ids.includes(e.id)?'selected':''}>#${e.id}　·　${esc(e.type)}　·　${len(e).toFixed(3)} m</option>`).join('')}</select></label>
 <div class="row"><label>Interior (°) <input style="width:82px" id="innerAngle" type="number" step="0.1" min="-45" max="45"></label><label>Exterior (°) <input style="width:82px" id="outerAngle" type="number" step="0.1" min="-45" max="45"></label><span>Positivo hacia el eje</span></div>
 <div class="band">Perfil en alzado · distancia y altura en metros</div>
 <div style="display:grid;grid-template-columns:175px 1fr;gap:12px;margin:10px 0"><textarea rows="12" id="wallContour" aria-label="Vértices"></textarea><div id="hlrPlot"></div></div>
 <div class="row"><button id="generateOC" class="standard" type="button">Calcular sólido</button><button type="button" class="standard" id="frontOC" disabled>Alzado SVG</button><button type="button" class="standard" id="stepOC" disabled>STEP</button><button type="button" class="standard" id="removeOC">Restablecer perfil</button></div>
 <p id="ocState"></p>`,()=>{
  if(!result||!wall||doc()!==d||key!==wallKey(d,wall))throw Error('Calcula el perfil antes de aplicarlo.')
  const {positions,indices,volume,gross}=result
  const ok=transact(()=>{wall.occt={contour,positions,indices,volume,gross,key,angles:result.angles}},'Editar perfil de muro')
  if(ok){switchView('three');choose([wall.id])}
 },'Aplicar perfil',730)
 const find=s=>modal.querySelector(s),box=find('#wallContour'),host=find('[name=host]'),state=find('#ocState'),front=find('#frontOC'),step=find('#stepOC'),preview=find('#hlrPlot'),apply=find('.primary'),gen=find('#generateOC')
 let wall,revision=0,result,contour,key,url
 function clear(){revision++;result=null;front.disabled=step.disabled=apply.disabled=true;preview.replaceChildren();if(url)URL.revokeObjectURL(url);gen.disabled=false;state.textContent='Introduce el perímetro sin repetir el primer punto. Se conservan los huecos existentes.'}
 function reset(){
  clear()
  wall=walls.find(e=>e.id===+host.value)
  find('#innerAngle').value=wall.occt?.angles?.[0]??0;find('#outerAngle').value=wall.occt?.angles?.[1]??0
  const L=len(wall),h=wall.h
  box.value=(wall.occt?.contour||[[0,0],[L,0],[L,h*.8],[L*.5,h],[0,h*.8]]).map(v=>v.map(n=>+n.toFixed(7)).join(', ')).join('\n')
  find('#removeOC').disabled=!wall.occt
 }
 reset();host.onchange=reset;box.oninput=clear
 find('#ftGeneral').onclick=()=>{clear();featureDialog(ctx,'fillet',wall)}
 find('#ftEarth').onclick=()=>{clear();featureDialog({...ctx,S},'surface',d.items.find(e=>e.k==='site')||{id:0})}
 modal.addEventListener('close',clear,{once:true})
 find('#innerAngle').oninput=find('#outerAngle').oninput=clear
 gen.onclick=async()=>{
  clear()
  if(location.protocol==='file:'){state.textContent='El motor OCCT se carga desde el servidor local de GABI.';return}
  const L=len(wall),h=wall.h
  contour=box.value.trim().split(/\r?\n/).map(x=>x.trim().split(/[,;\s]+/).map(Number))
  if(contour.length<3||contour.length>160||contour.some(a=>a.length!==2||!a.every(Number.isFinite)||a[0]<0||a[0]>L+1e-6||a[1]<0||a[1]>h+1e-6)){state.textContent='Usa pares x, y dentro del largo y la altura del muro.';return}
  const start=contour[0],end=contour.at(-1)
  if(start[0]===end[0]&&start[1]===end[1])contour.pop()
  const ver=revision,openings=d.items.filter(e=>e.host===wall.id&&['door','window','opening'].includes(e.k))
  key=wallKey(d,wall)
  state.textContent='Calculando con Open CASCADE…';gen.disabled=true
  try{
   const data=await calculateProfile(d,wall,{contour,interior:find('#innerAngle').value,exterior:find('#outerAngle').value,withFiles:true})
   if(ver!==revision)return
   gen.disabled=false
   result=data
   const img=new Image()
   url=URL.createObjectURL(new Blob([data.svg],{type:'image/svg+xml'}));img.src=url;preview.replaceChildren(img)
   state.textContent=`Volumen bruto ${data.gross.toFixed(5)} m³　·　Neto ${data.volume.toFixed(5)} m³　·　${openings.length} huecos`
   front.disabled=step.disabled=apply.disabled=false
  }catch(e){if(ver===revision){gen.disabled=false;state.textContent=e.message}}
 }
 step.onclick=()=>saveBlob(result.step,'Muro-'+wall.id+'.step','application/step')
 front.onclick=()=>saveBlob(result.svg,'Alzado-'+wall.id+'.svg','image/svg+xml')
 find('#removeOC').onclick=()=>{if(transact(()=>delete wall.occt,'Restablecer perfil'))modal.close()}
}
