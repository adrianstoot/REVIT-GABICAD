// Parametric Schedules & Material Takeoffs with fx Calculated Value Columns,
// Combine Parameters, 2nd-Level Grouping with Headers, Conditional Formatting & Inline Editing!
import {solidVolume,solve} from './formulas.js'
import {kinds,len,annotation} from './model.js'
import {inPhase} from './phases.js'
import {netArea,layered} from './layers.js'
import {brepRegistry} from './brep-kernel.js'
import {effectivePriority,isCoreLayer} from './layer-joins.js'
import {expandNestedFamilies} from './family-solver.js'
import {esc,num,areaOf} from './plan.js'
import {reinforcement} from './reinforcement.js'

const digits={length:3,area:3,volume:4,mass:3,count:0,thickness:2,height:2,width:2}
const labels={id:'ID',category:'Categoría',type:'Familia y tipo',level:'Nivel',material:'Material',layer:'Función',priority:'Prioridad',core:'Núcleo',thickness:'Espesor (mm)',count:'Cantidad',length:'Long. (m)',area:'Área neta (m²)',volume:'Volumen (m³)',mass:'Masa (kg)',mark:'Marca',assemblyCode:'Código montaje',notes:'Comentarios'}
const sums=['count','length','area','volume','mass']
const collate=new Intl.Collator('es',{numeric:true,sensitivity:'base'})
const lower=s=>String(s??'').toLocaleLowerCase('es')
const show=(k,v)=>v==null?'':typeof v==='number'&&(Object.hasOwn(digits,k)||k.startsWith('fx_'))?num(v,digits[k]??2):typeof v==='boolean'?(v?'Sí':'No'):String(v)
const sum=(list,k)=>list.some(r=>typeof r[k]==='number')?list.reduce((v,r)=>v+(Number(r[k])||0),0):null

function catalog(d,takeoff,stored){
 const fields={...labels}
 if(!takeoff){delete fields.layer;delete fields.priority;delete fields.core;delete fields.thickness;delete fields.mass}
 for(const p of d.parameters||[])fields[p.id]=p.name
 for(const fx of stored?.calcCols||[])if(fx?.id&&fx?.name)fields[fx.id]='fx · '+fx.name
 if(stored?.combine?.name&&stored.combine.f1&&stored.combine.f2)fields._combined=stored.combine.name
 return fields
}

function evalCalcRow(row,fx){
 try{
  const vars={
   count:Number(row.count)||1,
   length:Number(row.length)||0,
   area:Number(row.area)||0,
   volume:Number(row.volume)||0,
   mass:Number(row.mass)||0,
   thickness:Number(row.thickness)||0,
   _out:fx.formula
  }
  return solve(vars)._out
 }catch{return null}
}

function records(d,s,takeoff,stored){
 const items=d.items.filter(e=>inPhase(d,s,e))
 const subset={...d,items}
 const data=[]
 for(const e of items){
  if(annotation(e.k)&&e.k!=='room'||['shaft','opening'].includes(e.k))continue
  const mode=kinds[e.k][2]
  const row={id:e.id,category:kinds[e.k][0],type:e.type,level:d.levels[e.l].name,material:e.mat,count:1,notes:e.notes||'',mark:e.mark||'',assemblyCode:e.assemblyCode||''}
  for(const p of d.parameters||[])if(p.categories.includes(e.k))row[p.id]=e.values?.[p.id]
  if(mode==='line')row.length=len(e)
  const bm=brepRegistry.get(e.id)
  if(layered(e.k)){
   row.area=netArea(subset,e)
   const t=e.k==='wall'?e.w:e.h
   row.volume=bm&&bm.booleanHistory?.length&&bm.volumeNet>=0?bm.volumeNet:row.area*t
   if(takeoff){
    const ratio=row.area*t>1e-6?row.volume/(row.area*t):1
    for(const l of e.layers||[{fn:'Cuerpo',prio:1,core:true,mat:e.mat,t}]){
     data.push({...row,layer:l.fn,priority:'P'+effectivePriority(l),core:isCoreLayer(l)?'Sí':'No',material:l.mat,volume:l.t*row.area*ratio,thickness:l.t*1000})
    }
   }else data.push(row)
  }else if(takeoff&&e.k==='compound'){
   const rawSum=e.solids.filter(p=>p.form!=='Vacío').reduce((v,p)=>v+solidVolume(p),0)
   const scale=bm&&rawSum>1e-6?bm.volumeNet/rawSum:1
   for(const [i,p] of e.solids.entries()){
    if(p.form==='Vacío')continue
    data.push({...row,material:p.mat,layer:(p.form||'Extrusión')+' '+(i+1),priority:'P1',core:'Sí',volume:solidVolume(p)*scale})
   }
  }else{
   if(mode==='rect')row.area=areaOf(e)
   if(bm&&bm.booleanHistory?.length&&bm.volumeNet>=0)row.volume=bm.volumeNet
   else if(['column','beam','footing','brace'].includes(e.k))row.volume=len(e)*e.w*e.h
   else if(['site','mass','pool'].includes(e.k))row.volume=row.area*e.h
   else if(e.k==='compound')row.volume=bm?bm.volumeNet:e.solids.filter(p=>p.form!=='Vacío').reduce((v,p)=>v+solidVolume(p),0)
   if(!takeoff||e.k!=='room')data.push(row)
  }
  if(e.k==='compound'&&e.nested?.length){
   const {sharedItems}=expandNestedFamilies(e,e.lookupTables)
   for(const sh of sharedItems){
    data.push({...row,category:sh.category,type:sh.name+' (Anidada compartida)',material:sh.material,layer:'Subfamilia compartida',priority:'P1',core:'Sí',volume:sh.volume,mark:sh.subId})
   }
  }
  if(takeoff&&e.bars){
   const b=reinforcement(d,e)
   data.push({...row,category:'Armadura estructural',type:'Barra Ø '+e.bars.diameter+' mm',material:'Acero',layer:'Armadura',count:b.count,area:null,length:b.total,volume:Math.PI*b.rad**2*b.total,mass:b.mass})
  }
 }
 // Compute fx Calculated Value columns and Combined Parameters for every record!
 const calcCols=stored?.calcCols||[],comb=stored?.combine
 for(const r of data){
  for(const fx of calcCols)r[fx.id]=evalCalcRow(r,fx)
  if(comb?.name&&comb.f1&&comb.f2){
   r._combined=[show(comb.f1,r[comb.f1]),show(comb.f2,r[comb.f2])].filter(Boolean).join(comb.sep??' - ')
  }
 }
 return data
}

const operators=['Contiene','No contiene','Igual a','Distinto de','Mayor que','Menor que']
function matches(row,c){
 if(!c.search)return true
 const item=row[c.by],a=lower(show(c.by,item)),b=lower(c.search)
 const n=Number(b.replace(',','.'))
 if(c.op===operators[0])return a.includes(b)
 if(c.op===operators[1])return !a.includes(b)
 if(item==null)return false
 const compare=typeof item==='number'&&Number.isFinite(n)?item-n:collate.compare(a,b)
 return c.op===operators[2]?compare===0:c.op===operators[3]?compare!==0:c.op===operators[4]?compare>0:compare<0
}

function options(d,key,takeoff){
 const stored=d.views[key]?.schedule
 const fields=catalog(d,takeoff,stored)
 const keys=Object.keys(fields)
 const c={by:'type',sort:takeoff?'material':'category',sort2:'',desc:false,op:operators[0],search:'',category:'Todas',itemize:true,totals:true,groupHeader:false,calcCols:[],combine:null,...stored}
 if(!keys.includes(c.sort))c.sort=keys[0]
 if(c.sort2&&!keys.includes(c.sort2))c.sort2=''
 if(!keys.includes(c.by))c.by='type'
 const selected=Array.isArray(c.keys)?[...new Set(c.keys.filter(k=>keys.includes(k)))]:[]
 c.keys=selected.length?selected:keys.filter(k=>takeoff?!['mark','notes'].includes(k):k!=='mark')
 return {c,fields}
}

export function schedule(d,s,takeoff,key){
 const {c,fields}=options(d,key,takeoff)
 const rows=records(d,s,takeoff,c).filter(row=>(c.category==='Todas'||row.category===c.category)&&matches(row,c))
 const cmpField=(a,b,f)=>{
  const x=a[f],y=b[f]
  return typeof x==='number'&&typeof y==='number'?x-y:collate.compare(x??'',y??'')
 }
 rows.sort((a,b)=>{
  const r1=cmpField(a,b,c.sort)
  if(r1)return c.desc?-r1:r1
  if(c.sort2){const r2=cmpField(a,b,c.sort2);if(r2)return r2}
  return a.id-b.id
 })
 const cols=c.keys,groups=new Map()
 for(const row of rows){
  const k=c.itemize?groups.size:(row[c.sort]+(c.sort2?'|'+row[c.sort2]:''))
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(row)
 }
 const isSummable=k=>sums.includes(k)||k.startsWith('fx_')
 const aggregate=(list,grand)=>cols.map((k,i)=>{
  if(grand&&i===0&&!isSummable(k))return 'Total general'
  if(isSummable(k))return show(k,sum(list,k))
  if(grand)return ''
  return list.every(x=>x[k]===list[0][k])?show(k,list[0][k]):'«varios»'
 })
 const values=Array.from(groups.values(),g=>({ids:[...new Set(g.map(r=>r.id))],cells:aggregate(g,false),groupKey:show(c.sort,g[0][c.sort])}))
 const total=c.totals&&rows.length?aggregate(rows,true):null
 return {cols,head:cols.map(k=>fields[k]),values,total,c,records:rows.length}
}

export function scheduleHTML(t,name,s){
 const {cols,values,total,c}=t
 const letters=cols.map((_,i)=>String.fromCharCode(65+(i%26)))
 const td=(cells,ids)=>cells.map((v,i)=>{
  const k=cols[i],edit=ids?.length===1&&c.itemize&&['notes','mark','type'].includes(k)
  const warn=c.condField===k&&c.condThreshold!==''&&Number(String(v).replace(',','.'))>Number(String(c.condThreshold).replace(',','.'))
  const isNum=k in digits||k.startsWith('fx_')
  return `<td class="${isNum?'numeric':''}" ${warn?'style="background:#ffd8d8;color:#9b1c1c;font-weight:600"':''}>${edit?`<input aria-label="${labels[k]||k}" data-${k==='type'?'schedtype':k}="${ids[0]}" value="${esc(v)}">`:esc(v)}</td>`
 }).join('')
 let lastGrp=null
 const bodyRows=values.map(({ids,cells,groupKey},ri)=>{
  let hdr=''
  if(c.groupHeader&&groupKey!==lastGrp){
   lastGrp=groupKey
   hdr=`<tr class="schedGrpHdr"><td colspan="${cols.length}" style="background:var(--band);font-weight:700;padding:4px 8px">${esc(groupKey||'Sin clasificar')}</td></tr>`
  }
  return hdr+`<tr data-row="${ids[0]}" data-members="${ids.join(',')}" class="${ids.some(id=>s.ids.includes(id))?'active':''}" ${c.striped&&ri%2?'style="background:var(--band)"':''}>${td(cells,ids)}</tr>`
 }).join('')
 return `<div class="scheduleTools"><button class="standard" data-c="scheduleEdit">Propiedades de tabla…</button><button class="standard" data-c="duplicate">Duplicar vista</button><button class="standard" data-c="csv">Exportar CSV</button><button class="standard" data-c="highlightModel">Resaltar en modelo</button><span>${esc(s.phase)}　·　${t.records} registros</span></div>
 <table class="gridSchedule ${c.striped?'striped':''}"><caption>${esc(name)}</caption><thead><tr>${t.head.map((h,i)=>`<th title="Columna ${letters[i]}"><button data-sortcol="${cols[i]}">${esc(h)}${c.sort===cols[i]?c.desc?' ▼':' ▲':''}</button></th>`).join('')}</tr></thead>
 <tbody>${bodyRows}</tbody>
 ${total?`<tfoot><tr>${td(total)}</tr></tfoot>`:''}</table>`
}

export function configureTable(d,s,takeoff,key,{dialog,check,input,transact,modal}){
 const {c,fields}=options(d,key,takeoff)
 const categories=['Todas',...[...new Set(records(d,s,takeoff,c).map(r=>r.category))].sort(collate.compare)]
 if(!categories.includes(c.category))categories.push(c.category)
 const pick=(title,name,value,includeNone=false)=>`<label><span>${title}</span><select name="${name}">${includeNone?'<option value="">(Ninguno)</option>':''}${Object.entries(fields).map(([k,n])=>`<option value="${k}" ${value===k?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`
 const choices=[...c.keys,...Object.keys(fields).filter(k=>!c.keys.includes(k))]
 const existingFx=c.calcCols?.[0]
 dialog(takeoff?'Propiedades de cómputo de materiales':'Propiedades de tabla de planificación',`<div class="scheduleForm"><section><div class="band">Campos de la tabla</div><div class="list">${choices.map(k=>`<div>${check(fields[k],'show_'+k,c.keys.includes(k))}<button type="button" class="standard" data-shift="-1" aria-label="Subir">↑</button><button type="button" class="standard" data-shift="1" aria-label="Bajar">↓</button></div>`).join('')}</div>
 <div class="band">Valor calculado (fx)</div>
 ${input('Nombre columna fx','fxName',existingFx?.name||'')}
 ${input('Fórmula (area, volume, length, count)','fxFormula',existingFx?.formula||'area * 145')}
 </section>
 <section><div class="band">Filtro</div>${input('Categoría','category',c.category,categories)}${pick('Filtrar por','by',c.by)}${input('Condición','op',c.op,operators)}${input('Valor','search',c.search)}
 <div class="band">Clasificación y agrupación (2 niveles)</div>${pick('Clasificar por (1.º)','sort',c.sort)}${pick('Luego por (2.º)','sort2',c.sort2||'',true)}
 ${check('Orden descendente','desc',c.desc)}${check('Encabezados de grupo','groupHeader',!!c.groupHeader)}${check('Detallar cada ejemplar','itemize',c.itemize)}${check('Totales generales','totals',c.totals)}${check('Filas con franjas alternas (Apariencia)','striped',!!c.striped)}
 <div class="band">Formato condicional</div>${pick('Resaltar si supera valor','condField',c.condField||'area')}${input('Umbral numérico (opcional)','condThreshold',c.condThreshold??'')}</section></div>`,v=>{
  let keys=Object.keys(v).filter(k=>k.startsWith('show_')).map(k=>k.slice(5))
  const calcCols=[...(c.calcCols||[])]
  const fxName=(v.fxName||'').trim(),fxFormula=(v.fxFormula||'').trim()
  if(fxName&&fxFormula){
   const fxId=existingFx?.id||'fx_1'
   const idx=calcCols.findIndex(x=>x.id===fxId)
   const item={id:fxId,name:fxName,formula:fxFormula}
   if(idx>=0)calcCols[idx]=item;else calcCols.push(item)
   if(!keys.includes(fxId))keys.push(fxId)
  }else if(!fxName&&existingFx){
   const idx=calcCols.findIndex(x=>x.id===existingFx.id)
   if(idx>=0)calcCols.splice(idx,1)
   keys=keys.filter(k=>k!==existingFx.id)
  }
  if(!keys.length)throw Error('Seleccione al menos un campo.')
  const cfg={keys,by:v.by,op:v.op,search:v.search.trim(),category:v.category,sort:v.sort,sort2:v.sort2||'',desc:!!v.desc,groupHeader:!!v.groupHeader,itemize:!!v.itemize,totals:!!v.totals,striped:!!v.striped,condField:v.condField,condThreshold:(v.condThreshold||'').trim(),calcCols}
  if(!cfg.itemize&&!keys.includes(cfg.sort))throw Error('Para agrupar, incluya el campo de clasificación en la tabla.')
  return transact(()=>{d.views[key]={...d.views[key],schedule:cfg}},'Propiedades de tabla')
 },'Aceptar',740)
 modal.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{
  const row=b.parentNode,prev=row.previousElementSibling,next=row.nextElementSibling
  if(+b.dataset.shift<0){if(prev)row.parentNode.insertBefore(row,prev)}
  else if(next)row.parentNode.insertBefore(next,row)
  row.scrollIntoView({block:'nearest'})
 })
}
