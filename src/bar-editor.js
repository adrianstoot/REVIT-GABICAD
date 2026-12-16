import {acceptsBars,barDefaults,layouts,reinforcement,validateBar,distribution} from './reinforcement.js'
import {esc,num} from './plan.js'
const read=s=>Number(String(s).replace(',','.'))
export function editBars(k,d,e,{dialog,modal,transact,input,check,toast,refresh,S}){
 const defaults={...barDefaults,...d.barDefaults}
 const initial={...defaults,cover:e?.cover??defaults.cover,...e?.bars}
 const area=k==='rebarArea'
 if(area){initial.direction='Ambas';initial.face='Ambas'}
 if(k==='coverConfig'||k==='cover'){
  const host=!!e
  return dialog(host?'Recubrimiento de armadura':'Configuración de recubrimiento',input('Distancia a la superficie (mm)','cover',host?initial.cover:defaults.cover)+'<p>'+(host?esc(e.type)+' · '+e.id+'<br>Se aplica a todas las caras del núcleo de hormigón.':'Valor inicial para los nuevos conjuntos de armadura.')+'</p>',v=>{
   if(!v.cover.trim())throw Error('Indique el recubrimiento.')
   const cover=read(v.cover),r={...initial,cover}
   validateBar(r)
   if(e?.bars)reinforcement(d,e,r)
   return transact(()=>{if(host){e.cover=cover;if(e.bars)e.bars.cover=cover}else d.barDefaults=r})
  })
 }
 const config=k==='rebarConfig'
 const h=config?{k:'wall',mat:'Hormigón',a:[0,0],b:[3,0],w:.25,h:2.5,id:-1}:e
 const body=`<div class="assemblyTitle"><b>${config?'Valores iniciales':esc(e.type)+'　·　'+e.id}</b><span>${config?'Ejemplo de 3000 × 2500 mm':'Barras rectas　·　Forma 00'}</span></div>
 <div class="barEditor"><div>
 ${input('Diámetro (mm)','diameter',initial.diameter)}
 ${input('Masa por metro (kg/m)','mass',initial.mass)}
 ${input('Recubrimiento (mm)','cover',initial.cover)}
 ${input('Regla de diseño','layout',initial.layout,layouts)}
 ${input('Cantidad','count',initial.count)}
 ${input('Separación (mm)','spacing',initial.spacing)}
 ${input('Fórmula (mm · usa ? resto)','formula',initial.formula)}
 ${check('Invertir dirección de distribución (Revit 2027)','flipLayout',!!initial.flipLayout)}
 ${input('Dirección','direction',initial.direction,['Principal','Transversal','Ambas'])}
 ${input('Caras','face',initial.face,['Primera','Segunda','Ambas'])}
 </div><div class="barPreview"><svg viewBox="0 0 360 218" id="barSketch"></svg><div id="barResult" aria-live="polite"></div></div></div>
 <div class="barFoot">${config?'Los valores se aplicarán a los conjuntos nuevos.':check('Ver en Rayos X','xray',true)}
 ${!config&&e.bars?'<button type="button" class="standard" id="removeBars">Quitar conjunto</button>':''}</div>
 <small>Modelo geométrico sin comprobación estructural. La dirección principal sigue el eje local X. La primera cara es la exterior en muros y la inferior en suelos y vigas.</small>`
 function values(v){
  const r={...initial,flipLayout:!!v.flipLayout}
  for(const key of Object.keys(barDefaults))if(v[key]!=null){
   if(!v[key].trim()&&key!=='formula')throw Error('Complete los campos numéricos.')
   r[key]=typeof barDefaults[key]==='number'?read(v[key]):v[key].trim()
  }
  validateBar(r)
  return r
 }
 dialog(config?'Configuración de armadura':area?'Armadura de área':'Armadura estructural',body,v=>{
  const r=values(v)
  if(config){if(r.layout===layouts[5])distribution(r,3);return transact(()=>{d.barDefaults=r})}
  reinforcement(d,e,r)
  const oldStyle=S.style
  if(v.xray)S.style='Rayos X'
  const success=transact(()=>{e.bars=r;e.cover=r.cover})
  if(!success){S.style=oldStyle;refresh()}
  return success
 },config?'Aceptar':e.bars?'Actualizar conjunto':'Colocar armadura',746)
 const form=modal.querySelector('form'),fields=form.elements
 const sketch=modal.querySelector('#barSketch'),result=modal.querySelector('#barResult'),ok=modal.querySelector('.primary')
 const redraw=()=>{
  const idx=fields.layout.selectedIndex
  fields.count.disabled=![1,3].includes(idx)
  fields.spacing.disabled=![2,3,4].includes(idx)
  fields.formula.disabled=idx!==5
  try{
   const r=values(Object.fromEntries(new FormData(form)))
   const model=reinforcement(d,h,r),{u,v,holes,bars}=model
   const scale=Math.min(316/u,178/v),x=(360-u*scale)/2,y=(218-v*scale)/2
   const coords=([a,b])=>[x+a*scale,y+(h.k==='wall'||h.k==='column'?v-b:b)*scale].join(',')
   let path=`<rect x="${x}" y="${y}" width="${u*scale}" height="${v*scale}" fill="#eef0f1" stroke="#66747c"/>`
   path+=holes.map(([a,b,c,f])=>`<path d="M${coords([a,b])}L${coords([c,b])}L${coords([c,f])}L${coords([a,f])}Z" fill="white" stroke="#82929d"/>`).join('')
   path+=bars.filter(o=>r.face!=='Ambas'||!o.side).map(o=>`<path d="M${coords(o.first)}L${coords(o.last)}" stroke="${o.axis?'#a44729':'#175e97'}" stroke-width="${Math.max(.85,r.diameter*scale/1000)}"/>`).join('')
   sketch.innerHTML=path
   result.textContent=`${model.count} barras　·　${num(model.total)} m　·　${num(model.mass)} kg`
   result.classList.remove('invalid');ok.disabled=false
  }catch(err){
   result.textContent=err.message;result.classList.add('invalid');sketch.innerHTML=''
   ok.disabled=!config
  }
 }
 form.oninput=ev=>{
  if(ev.target===fields.diameter)fields.mass.value=Math.round(Math.PI/4*read(fields.diameter.value)**2*7.85)/1000
  redraw()
 }
 const remove=modal.querySelector('#removeBars')
 if(remove)remove.onclick=()=>{if(transact(()=>{delete e.bars}))modal.close()}
 redraw()
}
