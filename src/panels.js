import {normalizeCircuits,powerLoad,circuitFor,panelName,panelCircuits,circuitTotals} from './circuits.js'
import {analyzeThreePhasePanel,balanceThreePhasePanel} from './engineering-real.js'
import {esc,num} from './plan.js'
const label=c=>c.slot+(c.poles>1?'–'+(c.slot+c.poles-1):'')
export function electricalUI(d,selected,{dialog,modal,transact,input,check,saveBlob,run,choose,switchView},command){
 const find=id=>d.items.find(e=>e.id===id)
 const panels=d.items.filter(e=>e.k==='panel')
 const loads=d.items.filter(powerLoad)
 const chosen=selected.filter(powerLoad)
 const current=chosen.length?circuitFor(d,chosen[0]):null
 const panel=selected.find(e=>e.k==='panel')?.id??current?.panel??panels[0]?.id??null
 const byId=id=>panels.find(e=>e.id===id)
 const panelList=active=>'<select aria-label="Cuadro" name="panel">'+[...panels,null].map(e=>`<option value="${e?.id||''}" ${(e?.id??null)===active?'selected':''}>${esc(panelName(e))}${e?' · '+esc(d.levels[e.l].name):''}</option>`).join('')+'</select>'
 const button=(k,v)=>`<button type="button" class="standard" id="${k}">${v}</button>`
 const get=id=>modal.querySelector('#'+id)
 const place=kind=>{modal.close();run(kind)}
 function schedule(id){
  const model=byId(id),list=panelCircuits(d,id)
  const rows=list.map(c=>[label(c),c.name,c.system,c.poles,num(c.voltage,0),c.ids.length,num(circuitTotals(d,c).watts,1)])
  const head=['Posición','Circuito','Sistema','Polos','V','Elementos','Potencia (W)']
  const total=['','Total conectado','','','',list.reduce((v,c)=>v+c.ids.length,0),num(list.reduce((v,c)=>v+circuitTotals(d,c).watts,0),1)]
  const ph=analyzeThreePhasePanel(d,id)
  const info=`<div class="powerHead">${panelList(id)}${button('addPanel','Colocar cuadro')}${button('newCircuit','Nuevo circuito…')}${button('balance3Ph','Equilibrar L1/L2/L3')}${button('savePanel','Exportar CSV')}</div>
  <div class="band">${esc(panelName(model))}　·　${model?esc(model.type):'Circuitos pendientes de asignar'}</div>
  <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:6px;background:var(--band);border-radius:4px;margin-bottom:6px;font-size:11px">
   <div><b>Fase L1:</b> ${ph.phasesW.L1} W (${ph.phasesA.L1} A)</div>
   <div><b>Fase L2:</b> ${ph.phasesW.L2} W (${ph.phasesA.L2} A)</div>
   <div><b>Fase L3:</b> ${ph.phasesW.L3} W (${ph.phasesA.L3} A)</div>
   <div><b>Neutro Iₙ:</b> ${ph.neutralA} A · <b>Demanda:</b> ${ph.demandKVA} kVA</div>
   <div style="color:${ph.balanced?'#2b8a3e':'#c92a2a'}"><b>Desequilibrio:</b> ${ph.imbalancePct}% ${ph.balanced?'OK':'Revisar'}</div>
  </div>
  <div class="list panelRows"><table><thead><tr>${head.map(k=>'<th>'+k+'</th>').join('')}<th></th></tr></thead><tbody>
  ${rows.map((r,i)=>`<tr><td>${r[0]}</td><td><button type="button" class="link" data-power="${i}">${esc(r[1])}</button></td>${r.slice(2).map(v=>'<td>'+esc(v)+'</td>').join('')}<td><button class="standard" type="button" data-editc="${i}">Editar…</button></td></tr>`).join('')||'<tr><td colspan="8">Sin circuitos asignados. Crea un circuito con luminarias o dispositivos compatibles.</td></tr>'}</tbody>
  <tfoot><tr>${total.map(v=>'<td>'+v+'</td>').join('')}<td></td></tr></tfoot></table></div>
  <p>${loads.filter(e=>!circuitFor(d,e)).length} componentes sin circuito　·　${panelCircuits(d,null).length} circuitos sin cuadro</p>
  <p>El vínculo entre componentes es lógico. Las potencias proceden de cada ejemplar. No se dimensionan cables ni protecciones.</p>`
  dialog('Tablas de paneles',info,null,'',840)
  modal.querySelector('[name=panel]').onchange=ev=>schedule(+ev.target.value||null)
  get('addPanel').onclick=()=>place('panel')
  get('newCircuit').onclick=()=>edit(null,id)
  get('balance3Ph').onclick=()=>{transact(()=>balanceThreePhasePanel(d,id),'Equilibrar fases L1/L2/L3');schedule(id)}
  modal.querySelectorAll('[data-power]').forEach(b=>b.onclick=()=>{modal.close();switchView('mep');choose([id,...list[b.dataset.power].ids].filter(Boolean))})
  modal.querySelectorAll('[data-editc]').forEach(b=>b.onclick=()=>edit(list[b.dataset.editc],id))
  get('savePanel').onclick=()=>saveBlob('\ufeff'+[[panelName(model)],head,...rows,total].map(row=>row.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n'),panelName(model)+'.csv','text/csv')
 }
 function edit(c,panel){
  const system=c?.system||chosen[0]?.system||'Alumbrado'
  const used=panelCircuits(d,panel)
  const slot=c?.slot||used.reduce((n,r)=>Math.max(n,r.slot+r.poles),1)
  const items=loads.filter(e=>!e.pin&&(!circuitFor(d,e)||circuitFor(d,e)===c))
  const ids=new Set(c?.ids||chosen.map(e=>e.id))
  const fields=`<div class="powerEditor"><div>
  ${input('Nombre de carga','name',c?.name||system+' '+slot)}<label><span>Cuadro</span>${panelList(panel)}</label>
  ${input('Sistema','system',system,['Alumbrado','Fuerza'])}${input('Posición inicial','slot',slot)}${input('Polos','poles',String(c?.poles||1),['1','2','3'])}${input('Tensión (V)','voltage',c?.voltage||230)}
  </div><div><div class="band">Luminarias y dispositivos disponibles</div><div class="list" id="powerLoads">${items.map(e=>`<div data-loadid="${e.id}">${check(e.id+'　'+e.type+' · '+d.levels[e.l].name+' · '+num(e.load||0,1)+' W','e'+e.id,ids.has(e.id))}</div>`).join('')}</div>
  <div class="powerHead">${button('allLoads','Todos')}${button('noLoads','Ninguno')}${button('lightPoint','Colocar luminaria')}</div></div></div>
  <div class="powerHead"><b id="circuitSummary"></b>${c?button('dropCircuit','Suprimir circuito'):''}</div>`
  dialog(c?'Editar circuito eléctrico':'Crear circuito eléctrico',fields,v=>{
   const ids=items.filter(e=>v['e'+e.id]&&e.system===v.system).map(e=>e.id)
   if(!ids.length)throw Error('Seleccione un componente compatible.')
   const next={id:c?.id||d.seq+1,ids,name:v.name.trim(),system:v.system,slot:+v.slot,poles:+v.poles,voltage:Number(v.voltage.replace(',','.')),panel:+v.panel||null}
   const trial={...d,seq:Math.max(d.seq,next.id),circuits:structuredClone(d.circuits||[])}
   if(c)trial.circuits[trial.circuits.findIndex(r=>r.id===c.id)]=next
   else trial.circuits.push(next)
   normalizeCircuits(trial)
   const ok=transact(()=>{d.seq=trial.seq;d.circuits=trial.circuits})
   if(ok)setTimeout(()=>schedule(+v.panel||null),0)
   return ok
  },c?'Aplicar':'Crear',755)
  const update=value=>{
   let count=0,total=0
   for(const div of modal.querySelectorAll('[data-loadid]')){
    const e=find(+div.dataset.loadid),box=div.querySelector('input')
    div.hidden=e.system!==modal.querySelector('[name=system]').value
    if(div.hidden)continue
    if(value!=null)box.checked=value
    if(box.checked){count++;total+=e.load||0}
   }
   get('circuitSummary').textContent=count+' componentes　·　'+num(total,1)+' W'
  }
  get('allLoads').onclick=()=>update(true);get('noLoads').onclick=()=>update(false)
  get('lightPoint').onclick=()=>place('light')
  if(c)get('dropCircuit').onclick=()=>{if(transact(()=>d.circuits=d.circuits.filter(o=>o.id!==c.id)))schedule(panel)}
  modal.querySelector('form').onchange=()=>update()
  update()
 }
 if(command==='editCircuit')edit(current,panel)
 else schedule(panel)
}
