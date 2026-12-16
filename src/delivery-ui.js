import {axisDialog} from './civil-axis-ui.js'
import {processBIM,inventory,bc3,attachIds,fixIDS,idIFC,projectData} from './delivery.js'
import {kinds,get,make,add,annotation} from './model.js'
import {esc,num} from './plan.js'
import defaultIDS from '../examples/Muros.ids'
import {priceSource} from './bc3-bank.js'
import {costBreakdown} from './bc3-editor.js'
import {deliveryBook,readBank,bankMatches} from './metadata-engine.js'
import {readTopics} from './topics.js'
import {solidDialog} from './solid-ui.js'
let last
const fileData=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
export const auditResults=(d)=>last?.d===d&&last.signature===signature(d)?last.list:undefined
const signature=d=>JSON.stringify([d.items,d.levels,d.parameters,d.sharedParams,d.coords,d.ifcMapping,d.phases])
const btn=(id,title)=>`<button type="button" class="standard" id="${id}">${title}</button>`
const table=(fields,rows)=>`<div class="deliveryGrid"><table><thead><tr>${fields.map(n=>'<th>'+esc(n)+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></div>`
export function exportProject(d,S,world,format='ifc43'){
 const state={...S,ids:[],hover:0,visible:e=>e.k!=='ifcRef',visual:()=>null,zones:false}
 try{world.rebuild(d,state,{noInstancing:true});return world.export(format)}
 finally{world.rebuild(d,S);world.render()}
}
export async function agentIDS(ctx,repair=false,preview=false){
 const d=ctx.getDoc(),prior=last?.d===d&&!last.link?last:null
 const xml=prior?.xml||defaultIDS
 let fixed=0
 if(repair){
  if(!prior||prior.signature!==signature(d))throw Error('Primero valida el modelo actual con IDS.')
  const list=prior.list.filter(f=>f.editable)
  if(list.length)fixIDS({items:structuredClone(d.items),ifcKey:d.ifcKey},list)
  if(list.length&&!ctx.transact(()=>{fixed=fixIDS(d,list)},'Corregir valores IDS'))throw Error('No se pudieron aplicar las correcciones.')
 }
 const sig=signature(d)
 const r=await processBIM({op:'ids',ifc:exportProject(d,ctx.S,ctx.world),ids:xml})
 if(d!==ctx.getDoc()||sig!==signature(d))throw Error('El modelo ha cambiado. Repite la auditoría.')
 const list=attachIds(d,r)
 if(preview)fixIDS({items:structuredClone(d.items),ifcKey:d.ifcKey},list.filter(f=>f.editable))
 last={d,signature:sig,list,xml}
 return {ok:true,preview,conforms:r.passed,requirements:prior?'Última especificación IDS del modelo':'Muros.ids de ejemplo',fixed,issues:list.length,fixable:list.filter(f=>f.editable).length,specifications:r.specifications.map(t=>({name:t.name,passed:t.passed,applicable:t.applicable})),examples:list.slice(0,6).map(f=>({id:f.id,key:f.key,expected:f.expected}))}
}
export function deliveryUI(k,ctx){
 const {d,S,world,modal,dialog,input,check,saveBlob,transact,choose,switchView,toast,refresh,doc}=ctx
 const find=s=>modal.querySelector(s)
 const click=(id,fn)=>{find('#'+id).onclick=()=>Promise.resolve().then(fn).catch(error=>{const target=find('.workState');if(target)target.textContent=error.message;else toast(error.message)})}
 const note='<p class="workState" role="status"></p>'
 const selected=d.items.filter(e=>S.ids.includes(e.id))
 const exportAll=()=>exportProject(d,S,world)
 if(k==='solidOC')return solidDialog(ctx)
 if(k==='classBIM'){
  const el=selected[0]||d.items.find(e=>e.k==='wall')||d.items[0]
  if(!el)return toast('Selecciona un elemento del modelo.')
  const list=selected.length?selected:[el]
  const data=projectData(d,el)
  const name=esc(kinds[el.k][0]+' · #'+el.id)
  dialog('Clasificación y parámetros',`<div class="band">${name}　·　${list.length} ejemplar(es)</div>`+
   input('OmniClass','OmniClass',el.classification?.OmniClass||'')+input('GuBIMClass','GuBIMClass',el.classification?.GuBIMClass||'')+
   check('Aplicar a todos los ejemplares del mismo tipo','type',false)+
   `<div class="band">${esc(data.location.epsg||'Coordenadas locales')}　·　E ${data.location.east}　N ${data.location.north}　Z ${data.location.z} m</div>`+
   table(['Parámetro','Ámbito','Valor','GUID'],data.parameters.map(p=>`<tr><td>${esc(p.name)}</td><td>${p.scope}</td><td>${esc(p.value)}</td><td>${esc(p.guid)}</td></tr>`).join(''))+
   btn('exportData','Descargar metadatos JSON')+btn('exportXlsx','Proyecto completo · Excel'),v=>{
    const targets=v.type?d.items.filter(e=>list.some(a=>a.k===e.k&&a.type===e.type)):list
    if(targets.some(e=>e.pin||e.k==='ifcRef'))throw Error('No se puede editar un vínculo o un ejemplar fijado.')
    transact(()=>{for(const e of targets)e.classification={...e.classification,OmniClass:v.OmniClass.trim(),GuBIMClass:v.GuBIMClass.trim()}},'Clasificar elementos')
   },'Aplicar',610)
  click('exportXlsx',()=>saveBlob(deliveryBook(d),d.name+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))
  click('exportData',()=>saveBlob(JSON.stringify(list.map(e=>projectData(d,e)),null,2),'Metadatos.json','application/json'))
  return
 }
 if(k==='estimateBC3'){
  const list=inventory(d)
  if(!list.length)return toast('No hay mediciones locales.')
  const rows=list.map((r,i)=>`<tr><td>${esc(r.cat)}</td><td>${esc(r.title)}<button type="button" class="bankSource">${esc(r.source?.code||'')}</button></td><td>${r.unit}</td><td>${num(r.qty,4)}</td><td><input aria-label="Precio unitario ${i+1}" class="price" value="${r.price}"></td><td class="amount"></td></tr>`).join('')
  dialog('Presupuesto · FIEBDC-3',`<div class="band">${esc(d.name)}　·　${list.length} partidas</div><div class="row"><label>Banco BC3 <input type="file" id="bankFile" accept=".bc3"></label><button type="button" class="standard" id="matchBank" disabled>Asignar coincidencias</button></div><div id="bankStatus"></div>`+table(['Capítulo','Partida','Ud.','Medición','Precio (€)','Importe (€)'],rows)+
   '<div class="row"><span>Sin impuestos　·　El precio 0 indica una partida sin valorar.</span><b class="push" id="totalBC3"></b></div>'+note+btn('exportBC3','Exportar BC3')+btn('costBook','Excel'),()=>{
    update()
    return transact(()=>{d.prices={...d.prices,...Object.fromEntries(list.map(r=>[r.key,r.price]))};d.priceSources=Object.fromEntries(list.filter(r=>r.source).map(r=>[r.key,r.source]))},'Precios de proyecto')
   },'Guardar precios',860)
  function update(){
   let total=0
   modal.querySelectorAll('.price').forEach((el,i)=>{
    const p=Number(el.value.trim().replace(',','.'))
    if(!Number.isFinite(p)||p<0||p>1e10)throw Error('Precio no válido en la fila '+(i+1))
    list[i].price=+p.toFixed(2)
    const line=Number((list[i].price*list[i].qty).toFixed(2))
    total+=line;el.closest('tr').querySelector('.amount').textContent=num(line)
   })
   find('#totalBC3').textContent=num(total)+' €';find('.workState').textContent=''
  }
  update()
  const matchButton=find('#matchBank'),bankLabel=find('#bankStatus')
  let bank=[],matches=[]
  function assign(i,r){
   const el=modal.querySelectorAll('.price')[i]
   list[i].source=priceSource(r)
   el.value=r.price.toFixed(2)
   const label=el.closest('tr').querySelector('.bankSource')
   label.textContent=r.code+(r.parts?.length?' · Editar descompuesto…':' · '+r.title)
   label.title=(r.parts||[]).map(t=>t.code+' · '+t.title+' × '+t.qty+' · '+t.price+' €').join('\n')
  }
  find('#bankFile').onchange=async e=>{
   const f=e.target.files[0];if(!f)return
   matchButton.disabled=true
   try{
    if(f.size>48*1024*1024)throw Error('Selecciona un banco de hasta 48 MiB.')
    bank=readBank(await f.arrayBuffer(),f.name)
    if(!modal.contains(matchButton))return
    matches=bankMatches(list,bank)
    const n=matches.filter(Boolean).length
    bankLabel.textContent=bank.length+' conceptos · '+n+' coincidencias únicas de nombre y unidad. Para otra referencia, pulsa el nombre de la partida.'
    matchButton.disabled=!n
   }catch(error){bank=[];bankLabel.textContent=error.message}
  }
  click('matchBank',()=>{matches.forEach((r,i)=>{if(r)assign(i,r)});update()})
  modal.querySelectorAll('.price').forEach((el,i)=>{
   const cell=el.closest('tr').cells[1]
   const source=cell.querySelector('.bankSource')
   if(list[i].source?.parts?.length)source.textContent+=' · Editar descompuesto…'
   source.onclick=ev=>{
    if(!list[i].source?.parts?.length)return
    ev.stopPropagation()
    try{costBreakdown(list[i],edited=>{assign(i,edited);update()})}
    catch(e){bankLabel.textContent=e.message}
   }
   cell.style.cursor='pointer'
   cell.onclick=()=>{
    if(!bank.length){bankLabel.textContent='Abre un banco BC3 para vincular conceptos.';return}
    const options=bank.filter(c=>c.unit.trim().toLowerCase().replace('²','2').replace('³','3')===list[i].unit.toLowerCase())
    if(!options.length){bankLabel.textContent='Sin conceptos compatibles con la unidad '+list[i].unit;return}
    bankLabel.textContent=list[i].title+'　'
    const pick=document.createElement('select')
    pick.style.maxWidth='460px'
    pick.add(new Option('Asignar referencia de '+list[i].unit+'…',''))
    options.forEach((c,j)=>pick.add(new Option(c.code+' · '+c.title+' · '+c.price.toFixed(2)+' €',String(j))))
    pick.onchange=()=>{if(pick.value!==''){try{assign(i,options[Number(pick.value)]);update()}catch(e){bankLabel.textContent=e.message}}}
    bankLabel.append(pick)
   }
  })
  click('costBook',()=>{update();saveBlob(deliveryBook(d,list),d.name+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')})
  find('.deliveryGrid').oninput=e=>{
   if(e.target.matches('.price')){
    const i=[...modal.querySelectorAll('.price')].indexOf(e.target)
    if(list[i]){delete list[i].source;e.target.closest('tr').querySelector('.bankSource').textContent=''}
   }
   try{update()}catch(e){find('.workState').textContent=e.message;find('#totalBC3').textContent=''}}
  click('exportBC3',()=>{update();saveBlob(bc3(d,list),d.name+'.bc3')})
  return
 }
 if(k==='auditIDS'){
  const linked=(d.links||[]).filter(l=>l.originalIFC)
  dialog('Comprobar requisitos · IDS 1.0',
   `<label><span>Modelo de entrega</span><select id="targetIFC"><option value="">Proyecto completo · IFC 4.3</option>${linked.map((l,i)=>`<option value="${i}">${esc(l.name)} · ${esc(l.schema)}</option>`).join('')}</select></label>
   <label><span>Archivo de requisitos</span><input type="file" accept=".ids" id="idsFile"></label>
   <div id="idsMode">Sin archivo se utiliza el ejemplo de disciplina de muros.</div>
   <div class="row">${btn('testIDS','Comprobar')}${btn('getIDS','Ejemplo .ids')}${btn('getIFC','Descargar IFC')}${btn('reportIDS','Informe JSON')}</div>${note}
   <div id="idsRows"></div><div class="row">${btn('pickIDS','Seleccionar en modelo')}${btn('fixIDS','Aplicar valores marcados y comprobar')}</div>`,null,'',880)
  let xml=defaultIDS,findings=[],report,runId=0
  const clear=()=>{runId++;report=null;findings=[];find('#idsRows').replaceChildren();find('.workState').textContent='';for(const id of ['fixIDS','pickIDS','reportIDS'])find('#'+id).disabled=true}
  clear()
  const source=()=>linked[find('#targetIFC').value]
  find('#targetIFC').onchange=clear
  find('#idsFile').onchange=async e=>{clear();const f=e.target.files[0];xml=f?await f.text():defaultIDS;find('#idsMode').textContent=f?f.name:'Ejemplo de disciplina de muros'}
  async function checkNow(){
   clear()
   const id=runId,sig=signature(d),link=source()
   const label=find('.workState')
   label.textContent='Comprobando el esquema IDS y las entidades IFC…'
   const r=await processBIM({op:'ids',ifc:link?.originalIFC||exportAll(),ids:xml})
   if(id!==runId||!modal.open||label!==find('.workState'))return
   if(d!==doc()||sig!==signature(d))throw Error('El modelo ha cambiado. Repite la comprobación.')
   report=r;findings=attachIds(d,r)
   if(link)for(const issue of findings){issue.editable=false;issue.id=d.items.find(e=>link.ids.includes(e.id)&&e.globalId===issue.guid)?.id}
   last={d,signature:sig,list:findings,xml,link}
   const ok=r.specifications.filter(x=>x.passed).length
   label.textContent=`${r.schema}　·　${ok}/${r.specifications.length} especificaciones superadas　·　${findings.length} fallos`
   find('#idsRows').innerHTML=r.specifications.map(x=>`<div class="band">${esc(x.name)}　·　${x.applicable} aplicables　·　${!x.compatible?'Versión incompatible':x.passed?'Conforme':'Revisar'}</div>`).join('')+
    table(['Corregir','Elemento','Propiedad','Observación','Valor exigido'],findings.map((f,i)=>`<tr><td>${f.editable?'<input type="checkbox" data-fix="'+i+'">':''}</td><td>${esc(f.entity)} #${f.id??f.step}</td><td>${esc(f.key||f.facet)}</td><td>${esc(f.reason)}</td><td>${esc(f.expected)}</td></tr>`).join(''))
   find('#reportIDS').disabled=false
   find('#pickIDS').disabled=!findings.some(x=>x.id)
   find('#fixIDS').disabled=!findings.some(x=>x.editable)
  }
  click('testIDS',checkNow)
  click('getIFC',()=>saveBlob(source()?.originalIFC||exportAll(),source()?.name||d.name+'-4.3.ifc','application/x-step'))
  click('getIDS',()=>saveBlob(defaultIDS,'Muros.ids','application/xml'))
  click('reportIDS',()=>saveBlob(JSON.stringify(report,null,2),'Resultados-IDS.json','application/json'))
  click('pickIDS',()=>{modal.close();switchView('three');choose([...new Set(findings.map(f=>f.id).filter(Boolean))])})
  click('fixIDS',async()=>{
   if(!auditResults(d))throw Error('Repite la comprobación antes de aplicar cambios.')
   const fixes=[...modal.querySelectorAll('[data-fix]:checked')].map(t=>findings[+t.dataset.fix])
   if(!fixes.length)throw Error('Marca los valores que quieras aplicar.')
   if(transact(()=>fixIDS(d,fixes),'Aplicar requisitos IDS'))await checkNow()
  })
  return
 }
 if(k==='axisIFC')return axisDialog(ctx,exportAll)
 if(k==='issuesBCF'){
  const issues=(d.issues||[]).map(r=>({...r,point:[r.p?.[0]||0,-(r.p?.[1]||0),d.levels[r.l]?.y||0],guids:[...new Set([...(r.bcfGuids||[]),...(r.ids||[r.elementId]).map(i=>get(d,i)).filter(Boolean).map(e=>idIFC(d,e))])]}))
  dialog('Intercambio de incidencias · BCF 3.0',table(['Título','Estado','Responsable','Objetos'],issues.map(r=>`<tr><td>${esc(r.title)}</td><td>${esc(r.status)}</td><td>${esc(r.assignee)}</td><td>${r.guids.length}</td></tr>`).join(''))+note+'<label><span>Abrir incidencias BCF 3.0</span><input type="file" accept=".bcf,.bcfzip" id="openBCF"></label><div id="bcfList"></div>'+btn('addTopics','Incorporar nuevas')+btn('getBCF','Exportar BCF 3.0'),null,'',680)
  if(!issues.length)find('.workState').textContent='Crea una incidencia en Colaborar o ejecuta la comprobación de interferencias.'
  let fresh=[]
  const insert=find('#addTopics')
  insert.disabled=true
  find('#openBCF').onchange=async ev=>{
   insert.disabled=true
   try{
    fresh=await readTopics(ev.target.files[0],d)
    if(!modal.contains(insert))return
    find('#bcfList').innerHTML=table(['Nuevas incidencias','Responsable','Objetos vinculados'],fresh.map(t=>`<tr><td>${esc(t.title)}</td><td>${esc(t.assignee)}</td><td>${t.ids.length}</td></tr>`).join(''))
    find('.workState').textContent=fresh.length+' nuevas incidencias. Se omiten las ya importadas.'
    insert.disabled=!fresh.length
   }catch(e){if(modal.contains(insert))find('.workState').textContent=e.message}
  }
  click('addTopics',()=>{
   if(doc()!==d)throw Error('Vuelve a abrir el proyecto.')
   if(transact(()=>{d.issues??=[];let seq=Math.max(0,...d.issues.map(t=>Number(t.id)||0));for(const row of fresh)d.issues.push({...row,id:++seq})},'Importar BCF')){
    modal.close();toast(fresh.length+' incidencias incorporadas')
   }
  })
  find('#getBCF').disabled=!issues.length
  click('getBCF',async()=>{const r=await processBIM({op:'bcf',issues,name:d.name,author:d.info?.autor||'GABI'});saveBlob(fileData(r.archive),d.name+'.bcf','application/zip')})
 }
}
