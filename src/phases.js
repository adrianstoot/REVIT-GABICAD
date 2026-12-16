export const initial=['Existente','Nueva construcción']
export const phaseFilters=['Mostrar todo','Mostrar completado','Mostrar demolición','Mostrar nuevos','Mostrar anterior + nuevo','Mostrar anterior + demolición','Mostrar temporales']
export function stateOf(d,e,phase){
 const i=d.phases.indexOf(phase),start=e.created??1,end=e.demolished??Infinity
 if(i<0)return 'new'
 if(start>i||end<i)return 'absent'
 return end===i?start===i?'temporary':'removed':i===start?'new':'existing'
}
const states=[['existing','removed','new','temporary'],['existing','new'],['removed'],['new'],['existing','new'],['existing','removed'],['temporary']]
export function inPhase(d,s,e){
 if(!d.phases)return true
 return (states[phaseFilters.indexOf(s.phaseFilter)]||states[0]).includes(stateOf(d,e,s.phase))
}
export function normalizePhases(d){
 d.phases??=initial.slice()
 if(!Array.isArray(d.phases)||d.phases.length<2||d.phases.length>150||d.phases.some(p=>typeof p!=='string'||!p.trim())||new Set(d.phases).size!==d.phases.length)throw Error('Las fases requieren nombres únicos.')
 for(const e of d.items){
 e.created??=1
 if(!Number.isInteger(e.created)||!d.phases[e.created]||e.demolished!=null&&(!Number.isInteger(e.demolished)||e.demolished<e.created||!d.phases[e.demolished]))throw Error('La fase de derribo no puede ser anterior a la de creación.')
 }
}
export function phaseDialog(d,s,{dialog,modal,esc,transact}){
 const phases=d.phases.map((name,i)=>({name,i}))
 const current=phases.find(p=>p.name===s.phase)||phases.at(-1)
 let selected=phases.indexOf(current)
 dialog('Proceso por fases','<div class="band">Fases de proyecto</div><div class="phaseForm"><div class="list"><table class="phaseRows"><thead><tr><th>N.º</th><th>Nombre</th><th>Creados</th><th>Derribados</th></tr></thead><tbody></tbody></table></div><div class="phaseButtons"><button type="button" class="standard" data-dir="before">Insertar antes</button><button type="button" class="standard" data-dir="after">Insertar después</button><button type="button" class="standard" data-dir="remove">Eliminar</button></div></div><p>El orden va del pasado al futuro. Solo se pueden eliminar fases sin elementos ni vistas asignadas.</p>',()=>{
 if(phases.some(p=>!p.name.trim())||new Set(phases.map(p=>p.name.trim().toLowerCase())).size!==phases.length)throw Error('Indique nombres únicos y no vacíos.')
 const previous=d.phases.slice(),target=phases.map(p=>p.name.trim())
 const shift=index=>phases.findIndex(p=>p.i===index)
 const updated=transact(()=>{
 for(const e of d.items){e.created=shift(e.created);if(e.demolished!=null)e.demolished=shift(e.demolished)}
 d.phases=target
 for(const state of [s,...Object.values(s.views)]){
 state.phase=target[shift(previous.indexOf(state.phase))]||target.at(-1)
 }
 })
 return updated
 },'Aceptar',640)
 const rows=modal.querySelector('.phaseRows tbody')
 function draw(){
 rows.innerHTML=phases.map((p,j)=>`<tr data-phase="${j}"><td>${j+1}</td><td><input aria-label="Nombre de fase" value="${esc(p.name)}"></td><td>${d.items.filter(e=>e.created===p.i).length}</td><td>${d.items.filter(e=>p.i>=0&&e.demolished===p.i).length}</td></tr>`).join('')
 function select(j){
 selected=j
 ;[...rows.rows].forEach((r,i)=>r.classList.toggle('focused',i===j))
 const p=phases[j]
 modal.querySelector('[data-dir=remove]').disabled=phases.length<=2||p===current||p.i>=0&&(d.items.some(e=>e.created===p.i||e.demolished===p.i)||Object.values(s.views).some(v=>v.phase===d.phases[p.i]))
 }
 ;[...rows.rows].forEach((r,i)=>{
 r.onclick=r.onfocusin=()=>select(i)
 r.querySelector('input').oninput=e=>phases[i].name=e.target.value
 })
 select(selected)
 }
 for(const button of modal.querySelectorAll('[data-dir]'))button.onclick=()=>{
 const dir=button.dataset.dir
 if(dir==='remove'){phases.splice(selected,1);selected=Math.max(0,selected-1)}
 else{if(dir==='after')selected++;phases.splice(selected,0,{name:'Fase '+(phases.length+1),i:-1})}
 draw();rows.rows[selected].querySelector('input').select()
 }
 draw()
}
