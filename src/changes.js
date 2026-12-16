import {kinds,validate} from './model.js'
import original from '../examples/Casa del Lago.gbi'
import {esc} from './plan.js'
import {lookup,snapshots} from './workspace.js'
const palette={added:'#138d43',changed:'#ed8517',removed:'#d02b43'}
const captions={added:'Añadidos',changed:'Modificados',removed:'Eliminados'}
const names={k:'Categoría',type:'Tipo',a:'Origen',b:'Extremo',t:'Posición',l:'Nivel',w:'Anchura',h:'Altura',off:'Desfase',mat:'Material',rot:'Ángulo',host:'Anfitrión',layers:'Capas',bars:'Armadura',notes:'Comentarios',params:'Parámetros',values:'Valores',created:'Creación',demolished:'Derribo'}
function equal(a,b){
 if(a===b)return true
 if(typeof a==='number'&&typeof b==='number')return Math.abs(a-b)<1e-8
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
}
export function differences(before,now){
 const key=e=>e.globalId?'ifc-'+e.globalId:'id-'+e.id
 const old=new Map(before.items.map(e=>[key(e),e])),changes=[]
 for(const e of now.items){
  const prev=old.get(key(e))
  if(!prev){changes.push({state:'added',e});continue}
  old.delete(key(e))
  const fields=[...new Set([...Object.keys(e),...Object.keys(prev)])].filter(k=>!(e.globalId&&k==='id')&&!equal(e[k],prev[k]))
  if(!equal(before.levels[prev.l],now.levels[e.l])&&!fields.includes('l'))fields.push('l')
  if(!equal(before.colors[prev.mat],now.colors[e.mat])&&!fields.includes('mat'))fields.push('mat')
  if(fields.length)changes.push({state:'changed',e,prev,fields})
 }
 for(const e of old.values())changes.push({state:'removed',e})
 return changes
}
export function changeViewer(d,{dialog,modal,viewport,cam,dflt,choose,switchView,versions=[]}){
 const options=[...versions.map(v=>({label:v.name+' · '+v.items.length+' elementos',load:()=>structuredClone(v)})),{label:'Casa del Lago · Proyecto original (216)',load:()=>structuredClone(original)}]
 dialog('Cambios de modelo de coordinación',`<div class="changeSources"><b>${esc(d.name)} · ${d.items.length} elementos</b> <label>Comparar con <select id="baseline"></select></label><button type="button" class="standard" id="pickModel">Abrir .gbi…</button><input type="file" id="baselineFile" hidden accept=".gbi,.json"></div>
 <div id="changeScope"></div><div class="changeGrid"><section><div id="changeFilter"></div><div id="changeList" class="list"></div></section><div class="changePreview"><canvas id="changeModel"></canvas><div><label><input id="unchanged" type="checkbox" checked>Mostrar contexto</label><button type="button" class="standard" id="changeFit">Ajustar</button></div></div></div>
 <div class="changeBottom"><span id="changeDetails"></span><button type="button" class="standard" disabled id="showChanges">Seleccionar en proyecto</button></div>`,null,'',988)
 const el=id=>modal.querySelector('#'+id)
 const select=el('baseline'),canvas=el('changeModel'),viewer=viewport(canvas),open=el('showChanges')
 const optionsUI=()=>{const index=select.selectedIndex;select.innerHTML=options.map((o,i)=>`<option value="${i}">${esc(o.label)}</option>`).join('');select.selectedIndex=Math.max(0,index)}
 let drawing,changes,chosen,colors,token=0,dead=false
 const state={...dflt(),ids:[],cam:cam(),preview:true,shadows:false,phase:d.phases.at(-1),visible:e=>colors.has(e.id)||el('unchanged').checked,changeColors:new Map()}
 const refresh=()=>{
  if(dead||!drawing)return
  const filter=[...modal.querySelectorAll('[data-state]:checked')].map(i=>i.dataset.state)
  const filtered=changes.filter(c=>filter.includes(c.state))
  const changedIds=new Set(changes.map(c=>c.renderId))
  if(!filtered.includes(chosen))chosen=null
  colors=new Map(filtered.map(c=>[c.renderId,palette[c.state]]))
  state.visible=e=>colors.has(e.id)||!e._removed&&!changedIds.has(e.id)&&el('unchanged').checked
  state.changeColors=colors
  state.ids=chosen?[chosen.renderId]:[]
  const list=el('changeList')
  list.innerHTML=filtered.map(c=>`<button type="button" data-renderid="${c.renderId}" class="${c===chosen?'marked':''}"><i style="background:${palette[c.state]}"></i><b>${c.e.id}</b> ${esc(c.e.type)}</button>`).join('')||'<p>Sin diferencias visibles.</p>'
  const selected=chosen?[chosen]:filtered
  const active=selected.filter(c=>c.state!=='removed')
  open.disabled=!active.length
  open.onclick=()=>{
   modal.close()
   const first=active[0].e
   switchView('p'+first.l);choose(active.map(c=>c.e.id))
  }
  const details=chosen?.fields?.map(k=>names[k]||k).join(' · ')
  el('changeDetails').textContent=chosen?kinds[chosen.e.k][0]+' · '+chosen.e.id+'　'+(details||captions[chosen.state]):filtered.length+' diferencias · Arrastra para orbitar y usa la rueda para acercar.'
  viewer.resize();viewer.rebuild(drawing,state);viewer.render()
 }
 async function compare(){
  const local=++token
  try{
   const before=validate(await options[select.selectedIndex].load())
   if(dead||token!==local)return
   changes=differences(before,d);chosen=null;state.cam=cam()
   drawing={...d,items:[...d.items],levels:[...d.levels,...before.levels]}
   // Keep the baseline geometry separate so its openings never affect the current model.
   const oldIds=new Map(before.items.map((e,i)=>[e.id,-i-1]))
   const removed=changes.filter(c=>c.state==='removed')
   const gone=new Set(removed.map(c=>c.e.id))
   const supports=new Set(removed.map(c=>c.e.host))
   if(removed.length)for(const e of before.items){
    if(!gone.has(e.id)&&!supports.has(e.id))continue
    drawing.items.push({...e,id:oldIds.get(e.id),l:e.l+d.levels.length,_removed:true,host:e.host?oldIds.get(e.host):undefined,bars:undefined})
   }
   for(const c of changes)c.renderId=c.state==='removed'?oldIds.get(c.e.id):c.e.id
   el('changeScope').textContent=d.ifcKey===before.ifcKey?'Mismo proyecto · Comparación por ID de elemento y GlobalId IFC.':'Identificadores de proyecto distintos. Se comparan los ID locales y los GlobalId IFC. Comprueba que pertenecen al mismo modelo.'
   el('changeFilter').innerHTML=Object.entries(captions).map(([k,v])=>`<label><input type="checkbox" data-state="${k}" checked><i style="background:${palette[k]}"></i>${v} (${changes.filter(o=>o.state===k).length})</label>`).join('')
   el('changeFilter').onchange=refresh
   refresh()
  }catch(err){if(!dead)el('changeScope').textContent='No se pudo comparar. '+err.message}
 }
 el('changeFit').onclick=()=>{state.cam=cam();refresh()}
 el('unchanged').onchange=()=>{state.cam.base=null;refresh()}
 el('changeList').onclick=ev=>{
  const id=ev.target.closest('[data-renderid]')?.dataset.renderid;if(!id)return
  chosen=chosen?.renderId===+id?null:changes.find(c=>c.renderId===+id)
  refresh()
 }
 el('pickModel').onclick=()=>el('baselineFile').click()
 el('baselineFile').onchange=async ev=>{
  const file=ev.target.files[0];if(!file)return
  try{
   const model=validate(JSON.parse(await file.text()))
   if(dead)return
   options.push({label:file.name,load:()=>structuredClone(model)})
   optionsUI();select.selectedIndex=options.length-1;compare()
  }catch(err){el('changeScope').textContent='Archivo no válido. '+err.message}
 }
 select.onchange=compare
 canvas.onpointerdown=ev=>canvas.setPointerCapture(ev.pointerId)
 canvas.onpointermove=ev=>{
  if(!canvas.hasPointerCapture(ev.pointerId))return
  state.cam.yaw-=ev.movementX*.01;state.cam.tilt=Math.min(1.56,Math.max(.01,state.cam.tilt+ev.movementY*.01));viewer.render()
 }
 canvas.onwheel=ev=>{ev.preventDefault();state.cam.zoom=Math.min(30,Math.max(.08,state.cam.zoom*(ev.deltaY<0?1.12:1/1.12)));viewer.render()}
 const observer=new ResizeObserver(()=>{if(!dead){viewer.resize();viewer.render()}})
 observer.observe(canvas)
 modal.addEventListener('close',()=>{dead=true;observer.disconnect();viewer.dispose()},{once:true})
 optionsUI()
 snapshots().then(saved=>{
  if(dead)return
  const local=saved.filter(v=>v.project===d.ifcKey)
  for(const entry of local)options.push({label:new Date(entry.at).toLocaleString('es-ES')+' · '+entry.count+' elementos',load:()=>lookup(entry.key)})
  optionsUI()
  if(!versions.length&&local.length&&token===0)select.selectedIndex=local.length>1?2:1
 }).catch(()=>{}).finally(()=>{if(!dead&&!token)compare()})
}
