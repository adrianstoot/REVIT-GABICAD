import {solveConstraints} from './constraint-solver.js'
import {solve} from './formulas.js'
import {esc} from './plan.js'
export function editReferences(initial,onSave){
 const {refPlanes:planes,constraints:locks,connectors,params,lookupTables}=structuredClone(initial)
 const box=document.createElement('dialog')
 box.id='referenceEditor';box.style='width:780px;padding:0;max-height:88vh;overflow:auto;background:var(--paper,#fff);color:inherit;border:1px solid #838b91;font:12px Segoe UI,sans-serif'
 document.body.append(box)
 const options=(values,current)=>values.map(v=>`<option ${v===current?'selected':''}>${esc(v)}</option>`).join('')
 const field=(k,v,w)=>`<input data-key="${k}" value="${esc(v??'')}" aria-label="${k}" style="width:${w}px">`
 const sel=(k,values,current)=>`<select aria-label="${k}" data-key="${k}">${options(values,current)}</select>`
 const cb=(k,v)=>`<input data-key="${k}" type="checkbox" aria-label="${k}" ${v?'checked':''}>`
 const remove=i=>`<button type="button" class="standard" data-remove="${i}" aria-label="Suprimir">×</button>`
 const find=s=>box.querySelector(s)
 function collect(){
  for(const row of box.querySelectorAll('[data-set]')){
   const o=({planes,locks,connectors})[row.dataset.set][+row.dataset.i]
   for(const input of row.querySelectorAll('[data-key]')){
    const k=input.dataset.key,v=input.value.trim()
    if(row.dataset.set==='connectors'){(o.expressions??={})[k]=v;continue}
    if(k==='planes')o.planes=v.split(/[\s,;]+/).filter(Boolean)
    else if(k==='value'||k==='pos')o[k]=v?Number(v.replace(',','.')):undefined
    else o[k]=input.type==='checkbox'?input.checked:v
   }
  }
 }
 function update(){
  const status=find('#refStatus')
  try{
   collect()
   const sol=solveConstraints(planes,locks,solve(params,lookupTables))
   if(!sol.converged)throw Error('Conflicto entre '+sol.conflicts.join(', '))
   sol.planes.forEach((p,i)=>{find('[data-result="'+i+'"]').textContent=p.pos.toFixed(5)})
   status.textContent=sol.rank+' ecuaciones independientes · '+sol.dof+' grados de libertad · '+sol.redundant.length+' cotas redundantes'
   status.style.color='#177344';find('#saveRefs').disabled=false
   return sol
  }catch(e){status.textContent=e.message;status.style.color='#ba231c';find('#saveRefs').disabled=true}
 }
 function draw(){
  const ids=planes.map(p=>p.id)
  box.innerHTML=`<style>#referenceEditor td,#referenceEditor th{padding:3px;text-align:left;border-bottom:1px solid #ddd}#referenceEditor table{border-collapse:collapse;width:100%}#referenceEditor input,#referenceEditor select{font:inherit;border:1px solid #abb5be;height:23px}#referenceEditor button{font:inherit;min-width:24px;padding:3px 8px}#referenceEditor input[type=checkbox]{vertical-align:middle}</style>
  <div class="bar" style="padding:8px 12px">Editar planos de referencia y cotas</div>
  <div style="padding:10px 14px"><div class="band">Planos de referencia · usa su ID en las fórmulas</div>
  <table><tr><th>ID</th><th>Nombre</th><th>Eje</th><th>Referencia</th><th>Posición (m)</th><th>Fijo</th><th>Resuelto</th><th></th></tr>
  ${planes.map((p,i)=>`<tr data-set="planes" data-i="${i}"><td>${field('id',p.id,112)}</td><td>${field('name',p.name,135)}</td><td>${sel('axis',['x','z','y'],p.axis)}</td><td>${sel('strength',['Strong','Weak','Origin'],p.strength||'Strong')}</td><td>${field('pos',p.pos,82)}</td><td>${cb('pinned',p.pinned)}</td><td data-result="${i}"></td><td>${remove(i)}</td></tr>`).join('')}</table>
  <button type="button" class="standard" id="newRef">Añadir plano</button>
  <div class="band" style="margin-top:8px">Cotas y restricciones · EQ admite varios ID separados por comas</div>
  <table><tr><th>Candado</th><th>Tipo</th><th>Referencias</th><th>Etiqueta</th><th>Valor (m)</th><th></th></tr>
  ${locks.map((c,i)=>`<tr data-set="locks" data-i="${i}"><td>${cb('locked',c.locked!==false)}</td><td title="${esc(c.id||'')}">${esc(c.kind)}</td>${c.kind==='EQ'?`<td colspan="3">${field('planes',c.planes.join(', '),470)}</td>`:`<td>${sel('planeA',ids,c.planeA)} → ${sel('planeB',ids,c.planeB)}</td><td>${sel('param',['',...Object.keys(params)],c.param)}</td><td>${field('value',c.value,75)}</td>`}<td>${remove(i)}</td></tr>`).join('')}</table>
  <button class="standard" id="newDim">Añadir cota</button> <button class="standard" id="newEq">Añadir EQ</button>
  ${connectors.length?`<div class="band">Conectores MEP · fórmulas</div><table><tr><th>Sistema</th><th>X</th><th>Y · altura</th><th>Z</th><th>Caudal / carga</th></tr>${connectors.map((c,i)=>`<tr data-set="connectors" data-i="${i}"><td>${esc(c.domain)}</td>${['x','y','z','flow'].map(k=>'<td>'+field(k,c.expressions?.[k]??c[k]??0,118)+'</td>').join('')}</tr>`).join('')}</table>`:''}
  <p id="refStatus" role="status"></p><div style="text-align:right"><button class="standard" id="saveRefs">Aceptar</button> <button class="standard" id="cancelRefs">Cancelar</button></div></div>`
  find('#newRef').onclick=()=>{collect();let n=1;while(planes.some(p=>p.id==='ref'+n))n++;planes.push({id:'ref'+n,name:'Plano '+n,pos:0,axis:'x',strength:'Weak'});draw()}
  const extra=()=>{let n=1;while(locks.some(c=>c.id==='D'+n))n++;return 'D'+n}
  find('#newDim').onclick=()=>{collect();locks.push({id:extra(),kind:'DIM',planeA:ids[0],planeB:ids[1],value:1,locked:false});draw()}
  find('#newEq').onclick=()=>{collect();locks.push({id:extra(),kind:'EQ',planes:ids.slice(0,3),locked:false});draw()}
  for(const b of box.querySelectorAll('[data-remove]'))b.onclick=()=>{collect();const row=b.closest('tr');(row.dataset.set==='planes'?planes:locks).splice(+row.dataset.i,1);draw()}
  find('#saveRefs').onclick=()=>{
   const r=update();if(!r)return
   try{onSave(r.planes,locks,connectors);box.close()}catch(e){find('#refStatus').textContent=e.message}
  }
  find('#cancelRefs').onclick=()=>box.close()
  update()
 }
 box.oninput=update;box.onclose=()=>box.remove();draw();box.showModal()
}
