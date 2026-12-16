import {guideCommand,resolveCommandKey,stopInteractiveTour} from './ai-ui-control.js'
import {len} from './model.js'

const normal=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
export function guideAnswer(text){
 const q=normal(text).replace(/[¡!,¿?.]/g,'').replace(/\s+/g,' ')
 if(/^(si|vale|ok|de acuerdo|adelante|guiame|llevame|ensename|muestrame|claro|perfecto)( (por favor|gracias|guiame|llevame|ensename|quiero|hazlo|claro|dale))*$/.test(q))return true
 if(/^(no|ahora no|no ahora|mejor no|cancelar|otro dia|mas tarde)( gracias| por favor)?$/.test(q))return false
 return null
}
const line='Marca el inicio y el final en planta. Esc termina la cadena.'
const two='Marca dos esquinas opuestas en la planta.'
const point='Elige el tipo en Propiedades y haz clic en la posición de inserción.'
const host='Haz clic en el eje de un muro del nivel activo, lejos de las esquinas. Comprueba el hueco en planta.'
const placement={
 wall:line,glass:line,door:host,window:host,column:point,footing:point,beam:line,brace:line,truss:line,
 floor:two,room:two,ceiling:two,roof:two,site:two,rail:line,ramp:line,stairs:'Configura el trazado en Propiedades y marca el arranque y el extremo de la escalera.',
 pipe:'Ajusta sistema, diámetro y desfase. Traza el eje de la tubería desde la conexión de origen hasta la de destino.',
 duct:'Configura la sección y el sistema. Marca el eje de cada tramo y encadena desde el extremo anterior.',
 light:point,air:point,machine:point,sprinkler:point,panel:point,grid:line,dim:'Marca las dos referencias que quieres medir y coloca la cota.',line,detailLine:line
}
const panels={
 estimateBC3:'Comprueba las cantidades por tipo y añade precios unitarios o carga un banco BC3. Un precio cero queda sin valorar.',
 sharedParams:'Revisa las definiciones y el GUID antes de importar o vincular el parámetro al proyecto.',
 classBIM:'Selecciona el elemento, elige el sistema de clasificación e indica su código.',
 solidOC:'Selecciona un muro recto. Define el perfil o los ángulos de las caras y revisa el volumen antes de aplicar.',
 family:'Elige la categoría y revisa la geometría y los parámetros del tipo antes de colocarlo.',
 auditIDS:'Elige el archivo IDS y examina los requisitos incumplidos por elemento antes de aplicar correcciones.',
 axisIFC:'Define las coordenadas del eje y revisa los tramos antes de exportar.',
 collab:'Comprueba el servidor y los usuarios antes de crear o abrir el proyecto compartido.',
 audit:'Revisa los pares de elementos detectados y localízalos en el modelo.',
 rebar:'Selecciona el anfitrión de hormigón y revisa recubrimiento, diámetro y separación del armado.',
 sheet:'Configura el formato y el número de plano. Coloca las vistas que necesites.',
 schedule:'Abre la tabla, revisa las categorías y configura los campos de los elementos.',
 materials:'Selecciona un material de la biblioteca y revisa sus propiedades antes de aplicarlo.',
 three:'Abre la vista 3D del modelo. Gira la vista con el cubo de navegación y usa la rueda para acercarte.',
 networks:'Comprueba el sistema y los extremos sin conectar de la red.',
 sizing:'Selecciona la red y comprueba los datos de caudal antes de revisar su dimensionamiento.',
 visibility:'Activa o desactiva las categorías de la vista actual y comprueba el resultado.',
 export:'Selecciona el formato de salida, revisa las opciones y elige el destino del archivo.',
 units:'Elige la unidad de longitud y la precisión para la visualización del proyecto.'
}
export function questionGoal(text){
 const q=normal(text)
 if(!/\bcomo (?!estas|te llamas)|\b(?:quiero aprender|me ensenas|ensename|guiame|ayudame|no se|explicame|paso a paso|puedo aprender)\b/.test(q))return null
 const priorities=[[/bc3|presupuesto|excel|xlsx/,'estimateBC3'],[/ids\b/,'auditIDS'],[/alineamiento|trazado civil/,'axisIFC'],[/export.*ifc/,'export'],[/parametro.*compartid/,'sharedParams'],[/familia/,'family'],[/clasificaci/,'classBIM'],[/colisi|interferen/,'audit'],[/cotas?|acotar/,'dim'],[/puerta/,'door'],[/ventana/,'window'],[/armadura|ferralla/,'rebar'],[/escalera/,'stairs'],[/tuber|saneamiento/,'pipe'],[/conducto/,'duct'],[/forjado|suelo|losa/,'floor'],[/equipo por lan|trabaj.*equipo|colabora/,'collab'],[/terreno|topografi/,'site']]
 const key=priorities.find(([rx])=>rx.test(q))?.[1]||resolveCommandKey(q)
 const cmd=guideCommand(key)
 if(!cmd||!placement[key]&&!panels[key])return null
 const curve=key==='wall'&&/curv|arco/.test(q)
 const shape=key==='stairs'&&(/caracol|espiral/.test(q)?'Caracol':/en u\b/.test(q)?'En U':/en l\b/.test(q)?'En L':null)
 const level=Number(q.match(/\bnivel\s*(\d+)/)?.[1])||null
 const length=key==='wall'&&q.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|metros?|m)\b(?!\s*(?:de )?(?:alt|anch|espesor))/)
 let metres=length?Number(length[1].replace(',','.'))/(length[2]==='mm'?1000:length[2]==='cm'?100:1):null
 const cost=key==='estimateBC3'?(/excel|xlsx/.test(q)?'costBook':/import|carga|banco/.test(q)?'bankFile':/export|gener/.test(q)?'exportBC3':null):null
 const options=[]
 const opt=(key,label,value)=>{if(value!=null)options.push({key,label,value})}
 const numeric=m=>m?Number(m[1].replace(',','.')):null
 const distance=m=>m?numeric(m)/(m[2]==='mm'?1000:m[2]==='cm'?100:1):null
 if(key==='pipe'){
  opt('system','Tipo de sistema',/saneamiento|residual|desague/.test(q)?'Saneamiento':/agua caliente/.test(q)?'Agua caliente':/incendio/.test(q)?'Protección contra incendios':/agua fria/.test(q)?'Agua fría':null)
  opt('w','Diámetro',distance(q.match(/(?:diametro|ø)\s*(?:de\s*)?(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/)||q.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\s+de diametro/))??(q.match(/dn\s*(\d+)/)?Number(q.match(/dn\s*(\d+)/)[1])/1000:null))
  opt('slopePct','Pendiente',numeric(q.match(/(\d+(?:[.,]\d+)?)\s*%/)))
 }
 if(['wall','window','door','column','glass','beam'].includes(key)){
  opt('h','Altura',distance(q.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m|metros?)\s+(?:de )?alt/)||q.match(/altura (?:de )?(\d+(?:[.,]\d+)?)\s*(mm|cm|m|metros?)/)))
  opt('w',key==='wall'?'Espesor':'Anchura',distance(q.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m|metros?)\s+(?:de )?(?:anch|espesor)/)||q.match(/(?:espesor|ancho|anchura) (?:de )?(\d+(?:[.,]\d+)?)\s*(mm|cm|m|metros?)/)))
 }
 if(key==='roof'){
  opt('roofStyle','Estilo de cubierta',/dos aguas/.test(q)?'Dos aguas':/cuatro aguas/.test(q)?'Cuatro aguas':/plana/.test(q)?'Plana':null)
  opt('roofSlope','Pendiente',numeric(q.match(/(\d+(?:[.,]\d+)?)\s*(?:°|grados)/)))
 }
 if(options.some(o=>o.key==='slopePct'&&o.value>15||o.key==='roofSlope'&&o.value>60||['h','w'].includes(o.key)&&o.value<=0))return {...cmd,unsupported:true,basic:'Ese valor queda fuera de los límites del editor. Admite pendientes de tubería entre 0 y 15 %, cubiertas entre 0 y 60° y dimensiones positivas.'}
 if(metres&&/altura de |espesor de |anchura de /.test(q.slice(0,q.indexOf(length[0]))))metres=null
 const detail=curve?'Activa Arco en Dibujar y marca ambos extremos del muro.':shape?'En Propiedades elige «'+shape+'» en Trazado y marca el arranque y el final.':placement[key]||panels[key]
 const tip=(options.length?options.map(o=>o.label+' '+displayOption(o)).join(' · ')+'. ':'')+detail+(metres?' Longitud objetivo de '+metres+' m.':'')+(cost?' Usa «'+({costBook:'Excel',bankFile:'Banco BC3',exportBC3:'Exportar BC3'})[cost]+'».':'')
 return {...cmd,shape,curve,level,metres,cost,tip,options,basic:'**'+cmd.tab+' → '+cmd.panel+' → '+cmd.label+'**'+(level?' · Nivel '+level:'')+'\n'+tip}
}

function displayOption(o){
 return String(o.value).replace('.',',')+(['w','h'].includes(o.key)?' m':o.key==='slopePct'?' %':o.key==='roofSlope'?'°':'')
}
function matches(o,e){
 if(!e)return false
 return typeof o.value==='number'?Math.abs((e[o.key]??(o.key==='slopePct'?0:NaN))-o.value)<.00001:e[o.key]===o.value
}
// The guide observes the application. Only real UI events can draw or edit.
let active
export function guideFollowUp(text){
 if(!active)return
 const q=normal(text).replace(/[¿?¡!.]/g,'').trim()
 if(/^(cancelar|salir|deten|parar|terminar|cierra|fin)( de la guia| la guia| guia)?$/.test(q)){active.stop();return 'Guía cerrada.'}
 if(/^(y ahora|que hago ahora|siguiente|repite|no lo veo|donde|no entiendo|sigue|continua|vuelve a senalar|que falta)$/.test(q))return active.explain()
}
export function endGuide(){active?.stop()}
export function startGuide(spec,ctx){
 endGuide();stopInteractiveTour()
 const {S,getDoc}=ctx,doc=getDoc(),root=document.querySelector('#aiPane'),chat=root?.querySelector('#aiChat')
 if(!chat)return 'Abre el panel del agente para iniciar la guía.'
 const at=spec.level?doc.levels.findIndex(l=>normal(l.name)==='nivel '+spec.level):S.level
 if(at<0)return 'No encuentro el Nivel '+spec.level+'. Crea ese nivel o indica uno existente.'
 if(placement[spec.key]){
  S.showProps=true;ctx.arrangeDock?.()
  if(S.view!=='p'+at)ctx.switchView('p'+at)
 }
 let prereq=['door','window'].includes(spec.key)&&!doc.items.some(e=>e.k==='wall'&&e.l===at)
 const card=document.createElement('section')
 card.id='guideCard';card.setAttribute('aria-live','polite')
 card.innerHTML='<header><b></b><button type="button" aria-label="Salir de la guía">×</button></header><strong></strong><p></p><footer><button type="button">Volver a señalar</button><button type="button">Salir</button></footer>'
 chat.before(card)
 const [close,again,finish]=card.querySelectorAll('button')
 let marked,stage,initial,cmd,timer,opened=false,completed=false,modelClick=false
 const unmark=()=>{marked?.classList.remove('guidedTarget');marked=null}
 function stop(){
  unmark();clearInterval(timer);card.remove();active=null
  document.removeEventListener('keydown',escape,true);document.removeEventListener('click',click,true)
 }
 function escape(ev){if(ev.key==='Escape'&&!ctx.modal?.open)stop()}
 function click(ev){if(marked?.contains(ev.target)&&stage==='tool')modelClick=true}
 active={stop,explain:()=>{
  again.click()
  return card.querySelector('strong').textContent+' · '+card.querySelector('p').textContent
 }}
 close.onclick=finish.onclick=stop
 document.addEventListener('keydown',escape,true);document.addEventListener('click',click,true)
 const show=(phase,title,body,el,force=false)=>{
  if(!card.isConnected)return
  const modal=ctx.modal?.open?ctx.modal:null
  if(modal&&!modal.contains(card))modal.append(card)
  if(!modal&&card.parentNode!==root)chat.before(card)
  if(stage!==phase||card.querySelector('p').textContent!==body){
   stage=phase;card.dataset.phase=phase
   card.querySelector('b').textContent=cmd.label+'  /  '+(placement[cmd.key]?doc.levels[at].name:cmd.tab)
   card.querySelector('strong').textContent=title
   card.querySelector('p').textContent=body
   if(phase==='done'){again.hidden=true;finish.textContent='Terminar'}
  }
  if(force||el!==marked){
   unmark()
   if(el){
    marked=el;el.classList.add('guidedTarget')
    el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
   }
  }
 }
 const find=s=>[...document.querySelectorAll(s)].find(el=>el.getClientRects().length>0)
 const target=(key,panel,force)=>{
  const sel='button[data-c="'+key+'"]',get=()=>find('#popup '+sel+', #ribbon '+sel)
  if(!get()&&panel&&force)find('#ribbon [data-panel="'+panel+'"] [data-fold]')?.click()
  return get()||find('#ribbon [data-panel="'+panel+'"] [data-fold]')
 }
 const prepare=()=>{
  cmd=prereq?guideCommand('wall'):spec
  initial=new Set(doc.items.map(e=>e.id));modelClick=false
  S.tab=cmd.tab;S.collapse=false;ctx.top?.()
 }
 const tick=(force=false)=>{
  if(!S.showAI||!card.isConnected||getDoc()!==doc){stop();return}
  if(completed)return
  const key=cmd.key,created=doc.items.find(e=>e.k===key&&e.l===at&&!initial.has(e.id)&&(prereq||spec.options.every(o=>matches(o,e)))&&(!spec.curve||e.curve)&&(!spec.shape||e.stairShape===spec.shape)&&(!['door','window'].includes(key)||doc.items.some(w=>w.id===e.host))&&(!spec.metres||Math.abs(len(e)-spec.metres)<.005))
  if(created){
   if(prereq){prereq=false;ctx.choose?.([],false);prepare();return tick(true)}
   completed=true
   return show('done','Elemento comprobado',cmd.label+' #'+created.id+(created.host?' en el muro #'+created.host:'')+(spec.curve?' · Arco':'')+(spec.shape?' · '+spec.shape:'')+(spec.metres?' · '+spec.metres+' m':'')+'. Pulsa Esc para salir del comando.',null)
  }
  if(!placement[key]&&(ctx.modal?.open||modelClick||opened)){
   opened=true
   if(ctx.modal?.open)return show('dialog','Revisa las opciones',spec.tip,spec.cost?find('#'+spec.cost):find('#modal .band, #modal input:not([type=hidden]),#modal select'),force)
   return show('review','Comprueba el resultado',spec.tip+' Puedes volver a abrir la herramienta.',null)
  }
  if(S.tool!==key){
   if(force&&(S.tab!==cmd.tab||S.collapse)){S.tab=cmd.tab;S.collapse=false;ctx.top?.()}
   const el=target(key,cmd.panel,force)
   return show('tool',cmd.tab+' → '+cmd.panel,(prereq?'Primero crea un muro en este nivel para alojar la abertura. ':'')+(el?.dataset.fold?'Despliega el grupo marcado y elige «'+cmd.label+'».':el?'Pulsa «'+cmd.label+'» en la cinta resaltada.':'Pulsa «Volver a señalar» para localizar '+cmd.label+'.'),el,force)
  }
  if(!prereq){
   const draft=ctx.getDraft?.()
   const pending=spec.options.find(o=>!matches(o,draft))
   if(pending){
    const field=find('#properties [data-field="'+pending.key+'"]')||find('#ribbon [data-draft="'+pending.key+'"]')
    const label=pending.label==='Diámetro'?'Anchura (diámetro)':pending.label==='Espesor'?'Anchura (espesor)':pending.label
    return show('option','Ajusta '+label.toLowerCase(),label+' en Propiedades · '+displayOption(pending)+'. '+(field?.tagName==='INPUT'?'Usa la unidad del proyecto y confirma con Intro.':'Elige el valor en el desplegable.'),field,force)
   }
  }
  if(spec.curve&&S.drawMode!=='arcStart')return show('option','Activa el trazado curvo','Pulsa Arco en Modificar → Dibujar. El muro conservará su curva como parámetro.',target('arcStart','Dibujar',true),force)
  const tracing=find('#properties [data-field="stairShape"]')
  if(spec.shape&&tracing&&tracing.value!==spec.shape)return show('option','Configura la escalera','En Trazado, elige «'+spec.shape+'».',tracing,force)
  const wrong=doc.items.find(e=>e.k===key&&!initial.has(e.id))
  show('place','Dibuja en '+doc.levels[at].name,(wrong?'El elemento #'+wrong.id+' no cumple el objetivo. Deshaz o corrige el trazado. ':'')+(prereq?line:spec.tip),find('#area'),force)
 }
 again.onclick=()=>{if(!ctx.modal?.open){opened=false;modelClick=false}tick(true)}
 prepare();tick(true);timer=setInterval(()=>tick(),170)
 return (prereq?'Necesitas un muro anfitrión. ':'')+'Te señalo «'+cmd.label+'». Sigue los pasos de la guía.'
}

