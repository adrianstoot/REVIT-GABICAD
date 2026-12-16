import {kinds,len} from './model.js'
import {esc} from './plan.js'
const attributes=['scale','detail','style','discipline','thin','shadows','cats','crop','cropShow']
const fields={type:'Familia y tipo',mat:'Material',level:'Nivel',mark:'Marca',notes:'Comentarios',system:'Sistema',h:'Altura (m)',w:'Anchura (m)',length:'Longitud (m)',id:'ID'}
const ops=['Contiene','Igual a','Distinto de','Comienza por','Mayor que','Menor que']
const fold=t=>String(t??'').trim().toLowerCase()
export function matchesFilter(d,e,r){
 if(!r||!r.enabled||r.category&&e.k!==r.category)return false
 const x=r.field==='level'?d.levels[e.l].name:r.field==='length'?e.b?len(e):undefined:/^p\d+$/.test(r.field)?e.values?.[r.field]:e[r.field]
 if(x==null)return false
 const a=fold(x),b=fold(r.value)
 const n=Number(b.replace(',','.'))
 const same=typeof x==='number'?Math.abs(x-n)<1e-8:a===b
 return [a.includes(b),same,!same,a.startsWith(b),Number(x)>n,Number(x)<n][r.op]
}
export function template(d,v){
 const settings=d.views[v]
 return d.templates?.find(t=>t.id===settings?.template)
}
function rules(d,v){return template(d,v)?.rules||d.views[v]?.rules||[]}
export function graphics(d,s,e){
 if(s.reveal)return
 const rule=rules(d,s.view).find(r=>matchesFilter(d,e,r))
 if(rule?.hide)return 'hide'
 if(rule?.halftone||rule?.transparency>0)return {color:/^#[0-9a-f]{6}$/i.test(rule.color)?rule.color:null,halftone:!!rule.halftone,transparency:Number(rule.transparency)||0}
 if(/^#[0-9a-f]{6}$/i.test(rule?.color))return rule.color
}
export function applyTemplate(d,s){
 const applied=template(d,s.view)
 if(applied)for(const k of attributes){
 const v=applied.settings[k]
 if(k==='cats'){if(Array.isArray(v))s.cats=[...v]}
 else if(typeof v===typeof s[k])s[k]=v
 }
}
export function viewDialog(k,d,s,{dialog,modal,transact,input,check,viewInfo}){
 const key=s.view,view=d.views[key]||{},selected=template(d,key)
 const save=patch=>{d.views[key]={...view,...patch}}
 const list=(opts,active)=>Object.entries(opts).map(([v,n])=>`<option value="${esc(v)}" ${String(active)===v?'selected':''}>${esc(n)}</option>`).join('')
 if(k==='startView'){
  const views=new Set(['three','mep',...d.levels.flatMap((l,i)=>['p'+i,'c'+i,'s'+i]),'north','south','east','west','section','schedule','quant','sheet',...Object.keys(d.views)])
  const choices={'':'Última vista abierta'}
  for(const key of views){
   const info=viewInfo(key)
   if(info.name)choices[key]=info.type+' · '+info.name
  }
  return dialog('Vista inicial',`<label><span>Abrir el proyecto en</span><select name="first">${list(choices,d.startView||'')}</select></label>`,v=>transact(()=>{d.startView=v.first}),'Aceptar',560)
 }
 if(k==='viewTemplate'){
  const templates=d.templates||[]
  const opts={'':'Sin plantilla',...Object.fromEntries(templates.map(t=>[t.id,t.name]))}
  const actions=['Asignar a esta vista','Aplicar una vez','Crear desde la vista actual','Actualizar desde la vista actual','Suprimir del proyecto']
  dialog('Plantillas de vista',`<div class="band">${esc(viewInfo().name)}</div>${input('Operación','action',templates.length?actions[0]:actions[2],actions)}
  <label><span>Plantilla</span><select name="template">${list(opts,selected?.id||templates[0]?.id||'')}</select></label>
  ${input('Nombre nuevo','title',viewInfo().name+' · '+(templates.length+1))}
  <p>La plantilla controla escala, detalle, estilo visual, disciplina, líneas finas, sombras, recorte, categorías y filtros. Para editar estos valores directamente, asigna «Sin plantilla».</p>`,v=>{
   const index=actions.indexOf(v.action),t=templates.find(x=>x.id===+v.template)
   if(!t&&![0,2].includes(index))throw Error('Elige una plantilla.')
   const name=v.title.trim()
   if(index===2&&(!name||templates.some(x=>fold(x.name)===fold(name))))throw Error('Elige un nombre de plantilla único.')
   const settings=structuredClone(Object.fromEntries(attributes.map(k=>[k,s[k]])))
   return transact(()=>{
    if(index===0){save({template:t?.id||null,rules:structuredClone(rules(d,key))});return}
    if(index===1){Object.assign(s,structuredClone(t.settings));save({template:null,rules:structuredClone(t.rules)});return}
    if(index===2){const id=++d.seq;(d.templates??=[]).push({name,id,settings,rules:structuredClone(rules(d,key))});save({template:id});return}
    if(index===3){t.settings=settings;t.rules=structuredClone(rules(d,key));return}
    for(const v of Object.values(d.views))if(v.template===t.id){v.template=null;v.rules=structuredClone(t.rules)}
    d.templates=templates.filter(x=>x!==t)
   })
  },'Aceptar',580)
  const form=modal.querySelector('form')
  form.onchange=()=>{
   const create=form.elements.action.selectedIndex===2
   form.elements.template.disabled=create
   form.elements.title.readOnly=!create
  }
  form.onchange();return
 }
 const catalog={...fields,...Object.fromEntries(d.parameters.map(p=>[p.id,p.name]))}
 const categories={'':'Todas',...Object.fromEntries(Object.keys(kinds).map(key=>[key,kinds[key][0]]))}
 const current=structuredClone(rules(d,key))
 const read=()=>Array.from(modal.querySelectorAll('#ruleTable tbody tr'),tr=>{
  const [enabled,category,field,op,value,hide,halftone,transparency,color]=tr.querySelectorAll('input,select')
  return {enabled:enabled.checked,category:category.value,field:field.value,op:op.selectedIndex,value:value.value,hide:hide.checked,halftone:halftone.checked,transparency:Math.max(0,Math.min(100,+transparency.value||0)),color:color.value}
 })
 dialog('Filtros de vista (Tramado y Transparencia · Revit 2027)',`<div class="band">${selected?'Plantilla · '+esc(selected.name):esc(viewInfo().name)}</div><p>Se aplica la primera regla activa que coincida, de arriba abajo. Un valor vacío con «Contiene» incluye cualquier valor del campo.</p>
 <div class="list"><table id="ruleTable"><thead><tr><th>Usar</th><th>Categoría</th><th>Parámetro</th><th>Condición</th><th>Valor</th><th>Ocultar</th><th>Tram.</th><th>Transp.%</th><th>Color</th><th></th></tr></thead><tbody></tbody></table></div>
 <div class="powerHead"><button type="button" class="standard" id="addFilter">Añadir regla</button><span id="affected"></span></div>${selected?'<p>La edición afecta a todas las vistas que utilizan esta plantilla.</p>':''}`,()=>{
  const edited=read()
  return transact(()=>{if(selected)selected.rules=edited;else save({rules:edited});s.ids=[]})
 },'Aceptar',980)
 const tbody=modal.querySelector('#ruleTable tbody')
 function count(){
  const cfg=read()
  modal.querySelector('#affected').textContent=d.items.filter(e=>cfg.some(r=>matchesFilter(d,e,r))).length+' coincidencias en el proyecto'
 }
 function add(r={enabled:true,category:'wall',field:'type',op:0,value:'',hide:false,halftone:false,transparency:0,color:'#146fc1'}){
  const tr=document.createElement('tr')
  tr.innerHTML=`<td><input aria-label="Activar" type="checkbox" ${r.enabled?'checked':''}></td><td><select>${list(categories,r.category)}</select></td><td><select>${list(catalog,r.field)}</select></td><td><select>${list(ops,r.op)}</select></td><td><input value="${esc(r.value)}"></td><td><input type="checkbox" aria-label="Ocultar" ${r.hide?'checked':''}></td><td><input type="checkbox" aria-label="Tramado" ${r.halftone?'checked':''}></td><td><input type="number" min="0" max="100" aria-label="Transparencia" value="${r.transparency||0}" style="width:48px"></td><td><input type="color" value="${esc(r.color)}"></td><td><button class="standard" type="button" aria-label="Eliminar">×</button></td>`
  tr.querySelector('button').onclick=()=>{tr.remove();count()}
  tbody.append(tr)
 }
 if(!current.length)add();else current.forEach(add)
 tbody.oninput=count;count()
 modal.querySelector('#addFilter').onclick=()=>{add();count()}
}
