import {tabs27,label27} from './ribbon27'
import {demo,blank,validate} from './model'
import {esc} from './plan'
import {toDXF,readDXF} from './exchange'

// The self-test runs only in the isolated in-memory edition of the app.
export async function selfCheck({S,model,draft,run,choose,resetDoc,snapshot,place,enabled,refresh,switchView,expand}){
 const failures=[],cases=[],layouts=[],availability={},menus={},started=performance.now()
 let group='Inicio',passed=0
 const fail=msg=>failures.push(group+' — '+msg)
 const expect=(result,detail)=>{if(result)passed++;else fail(detail)}
 const scenario=(name,fn)=>{
  group=name
  const start=failures.length
  try{fn()}catch(err){fail(String(err.message||err))}
  cases.push({name,ok:failures.length===start})
 }
 window.addEventListener('error',e=>fail(e.message))
 window.addEventListener('unhandledrejection',e=>fail(String(e.reason)))
 const q=(sel,root=document)=>root.querySelector(sel)
 const all=(sel,root=document)=>Array.from(root.querySelectorAll(sel))
 const get=sel=>{const el=q(sel);if(!el)throw Error('Falta '+sel);return el}
 const click=sel=>{const el=get(sel);if(el.disabled)throw Error('Desactivado '+sel);el.click()}
 const tab=k=>click('#tabs [data-tab="'+k+'"]')
 const item=k=>click('#ribbon .unit [data-c="'+k+'"]')
 const drops=k=>click('#ribbon [data-drop="'+k+'"]')
 const key=k=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}))
 const field=(sel,v)=>{const t=get(sel);t.value=v;t.dispatchEvent(new Event('change',{bubbles:true}))}
 const popup=get('#popup'),bar=get('#ribbon'),names=Object.keys(tabs27)
 const listKeys=els=>els.map(el=>el.dataset.c+(el.nextElementSibling?.hasAttribute('data-drop')?'*':'')).sort()
 const width=x=>{document.body.style.width=x+'px'}
 const tick=()=>new Promise(resolve=>setTimeout(resolve,12))
 const start=(view='p0')=>{
  if(get('#modal').open)get('#modal').close()
  popup.hidden=true
  Object.assign(S,{collapse:false,presentation:'',en:false,classic:false,below:false,omit:[],showProps:true,showTree:true,right:false,theme:'Claro',chain:true,autoJoin:false,justify:'Eje del muro'})
  width(2400);resetDoc(blank('Ensayo'),view)
 }
 scenario('Arranque',()=>{
  expect(model().items.length===259,'Ejemplo inicial incompleto')
  expect(q('#tabs .file')?.innerText==='Archivo','Idioma inicial')
  expect(all('#tabs [data-tab]').length===14,'Número de fichas')
  expect(q('#dock #browser')&&q('#dock #properties'),'Paneles acoplados')
  expect(q('#options').hidden,'Barra de opciones heredada')
  expect(q('#title').offsetHeight===26&&q('#tabs').offsetHeight===23&&bar.offsetHeight===96,'Alturas de cabecera')
 })
 for(const en of [false,true]){
  S.en=en
  for(const w of [930,1024,1280,1366,1440,1550,1920,2560,3840]){
   width(w)
   for(const name of names)scenario((en?'EN':'ES')+' '+w+' '+name,()=>{
    tab(name)
    const groups=[['Seleccionar','select'],...tabs27[name]]
    const mode={width:w,lang:en?'en':'es',tab:name,folded:[],used:0}
    layouts.push(mode)
    expect(bar.clientWidth===w,'Ancho de prueba '+bar.clientWidth)
    expect(bar.children.length===groups.length,'Paneles')
    expect(!bar.hidden&&bar.offsetHeight===96,'Altura de la cinta')
    expect(bar.scrollWidth<=bar.clientWidth+1,'Fuera de pantalla '+(bar.scrollWidth-bar.clientWidth)+' px')
    for(const [i,[title,...tools]] of groups.entries()){
     let panel=bar.children[i]
     mode.used+=panel.offsetWidth
     expect(panel.dataset.panel===title,'Orden de '+title)
     if(q('[data-fold]',panel)){
      mode.folded.push(title)
      q('[data-fold]',panel).click()
      panel=q('.group27',popup)
      expect(!popup.hidden&&panel?.dataset.panel===title,'Desplegar '+title)
      popup.hidden=true
     }
     const buttons=all('.unit button[data-c]',panel)
     const target=tools.flat().filter(x=>!x.startsWith('%')).map(k=>k.replace(/^[@#]/,'')).sort()
     expect(listKeys(buttons).join()===target.join(),'Botones de '+title)
     for(const btn of buttons){
      const k=btn.dataset.c
      expect(btn.ariaLabel===label27(k,en)&&!!q('.ico',btn),'Texto e icono de '+k)
      expect(btn.disabled===!enabled(k),'Estado de '+k)
      const span=q('span',btn)
      if(span)expect(span.offsetWidth<=btn.clientWidth+1,'Texto recortado '+k+' '+span.offsetWidth+'/'+btn.clientWidth)
     }
    }
   })
   await tick()
  }
 }
 start('three')
 for(const state of ['3D','Planta','Selección','Portapapeles','Plano']){
  if(state==='Planta')switchView('p0')
  if(state==='Selección'){resetDoc(demo(),'p0');choose([model().items.find(e=>e.k==='wall').id])}
  if(state==='Portapapeles')run('clipboard')
  if(state==='Plano')switchView('sheet')
  width(3840)
  for(const name of names)scenario(state+' · '+name,()=>{
   tab(name)
   for(const b of all('.unit button[data-c]',bar)){
    const k=b.dataset.c
    availability[k]??={label:label27(k),states:[]}
    if(!b.disabled&&!availability[k].states.includes(state))availability[k].states.push(state)
   }
   for(const b of all('.unit [data-drop]:enabled',bar)){
    const k=b.dataset.drop
    popup.hidden=true;b.click()
    const lines=all('button',popup)
    expect(!popup.hidden&&lines.length>0,'Desplegable de '+k)
    expect(lines.every(e=>e.textContent.trim()),'Entrada vacía de '+k)
    menus[k]=lines.map(e=>e.innerText.trim())
    popup.hidden=true
   }
  })
  await tick()
 }
 scenario('Archivo y categorías secundarias',()=>{
  start()
  click('#tabs .file')
  expect(all('.fileItems button').length===7,'Opciones principales')
  for(const [k,n] of [['new',5],['open',7],['saveas',4],['export',11],['print',3]]){
   get('.fileItems [data-c='+k+']').dispatchEvent(new PointerEvent('pointerenter'))
   expect(all('#recentFiles button').length>=n,'Opciones de '+k)
   for(const b of all('#recentFiles [data-folder]')){
    b.click();expect(!get('#fileSub').hidden&&all('#fileSub button').length>=2,'Submenú '+b.dataset.folder)
   }
  }
  click('#backstage [data-c=theme]')
  expect(get('#modal').open,'Opciones')
  get('#modal [name=language]').value='English';click('#modal .primary')
  expect(get('#tabs .file').innerText==='File','Cambio al inglés')
  run('language')
  expect(get('#tabs .file').innerText==='Archivo','Cambio al español')
 })
 scenario('Minimización y acceso rápido',()=>{
  start()
  click('#tabs [data-c=collapse]');expect(bar.hidden,'Fichas')
  for(const state of ['titles','buttons','full']){
   click('#tabs [data-c=collapse]')
   expect(!bar.hidden&&bar.dataset.presentation===state,'Modo '+state)
   if(state!=='full'){
    click('#ribbon [data-fold="1"]')
    expect(!popup.hidden&&q('[data-c=wall]',popup),'Desplegable minimizado')
    key('Escape')
   }
  }
  click('#title [data-c=quick]');click('#popup button')
  expect(!q('#title [data-c=open]'),'Ocultar Abrir')
  click('#title [data-c=quick]');click('#popup button')
  expect(q('#title [data-c=open]'),'Restaurar Abrir')
  click('#title [data-c=quick]');click('#popup button:last-child')
  expect(!get('#quickbar').hidden&&q('#quickbar [data-c=open]'),'Acceso rápido inferior')
 })
 scenario('Colocar muro, restricciones, profundidad y niveles',()=>{
  start();drops('wall');click('#popup .entry')
  expect(S.tool==='wall'&&q('#tabs .context')&&get('#options').hidden,'Ficha contextual')
  for(const title of ['Dibujar','Colocación','Restricción','Niveles'])expect(q('#ribbon [data-panel="'+title+'"]'),'Panel '+title)
  item('sideIn');expect(S.justify==='Cara interior','Interior')
  item('sideOut');expect(S.justify==='Cara exterior','Exterior');item('sideOut')
  item('depth');expect(draft().off===-draft().h,'Profundidad')
  field('#ribbon [data-draft=top]','Nivel 2')
  expect(!S.depth&&draft().off===0&&draft().topLevel===1,'Nivel superior')
  field('#ribbon [data-field=topOffset]','0,25')
  place({p:[0,0]});place({p:[6,0]})
  expect(Math.abs(model().items[0].h-3.55)<.001,'Altura conectada')
  key('Escape');key('Escape')
  expect(!S.tool&&!q('#tabs .context'),'Fin de muro')
 })
 scenario('Huecos alojados, selección, deshacer y rehacer',()=>{
  start();item('wall');place({p:[0,0]});place({p:[8,0]});run('cancel')
  const host=model().items[0]
  for(const [k,t] of [['door',2],['window',6]]){run(k);place({p:[t,0],host,t});run('cancel')}
  expect(model().items.length===3&&model().items.slice(1).every(e=>e.host===host.id),'Alojamiento')
  run('undo');expect(model().items.length===2,'Deshacer')
  run('redo');expect(model().items.length===3,'Rehacer')
  choose([host.id]);tab('Gestionar');item('saveSelection');click('#modal .primary')
  choose([]);tab('Gestionar');item('loadSelection');click('#modal .primary')
  expect(S.ids[0]===host.id,'Recuperar conjunto')
  expect(validate(JSON.parse(JSON.stringify(snapshot()))).items.length===3,'Ida y vuelta GBI')
  expect(readDXF(toDXF(model(),0),0).length>0,'Ida y vuelta DXF')
 })
 scenario('Muros rectangulares, suelos y unión automática',()=>{
  start();run('wall');item('rectangle');place({p:[0,0]});place({p:[8,6]});run('cancel')
  expect(model().items.length===4,'Cuatro lados')
  run('floor');place({p:[0,0]});place({p:[8,6]});run('cancel')
  expect(model().items.filter(e=>e.k==='floor').length===1,'Un solo suelo')
  run('wall');item('autoJoin');place({p:[4,.05]});place({p:[4,3]});run('cancel')
  expect(model().items.at(-1).a[1]===0,'Unión automática')
 })
 scenario('Sistemas, vistas y temas',()=>{
  start()
  for(const k of ['pipe','duct','tray','conduit']){
   tab('Sistemas');item(k)
   expect(S.tool===k&&q('#ribbon [data-draft=system]')&&q('#ribbon [data-c=riser]'),'Colocar '+k)
   place({p:[0,model().items.length]});place({p:[9,model().items.length]});run('cancel')
  }
  expect(model().items.length===4,'Tramos MEP')
  tab('Sistemas');item('mepView');expect(S.view==='mep'&&S.style==='Rayos X','Coordinación')
  for(const theme of ['Oscuro','Cabecera gris','Claro']){
   S.theme=theme;refresh()
   expect(document.body.classList.contains('dark')===(theme==='Oscuro'),'Tema '+theme)
  }
  tab('Vista');item('schedule');expect(q('#special tr[data-row]'),'Tabla de planificación')
 })
 scenario('Configuración y paneles',()=>{
  start();tab('Gestionar');drops('settings')
  expect(all('#popup .entry').length===16&&all('#popup hr').length===6,'16 opciones en 7 grupos')
  popup.hidden=true
  run('browser');expect(get('#browser').hidden,'Ocultar navegador')
  run('browser');expect(!get('#browser').hidden,'Recuperar navegador')
  run('props');expect(get('#properties').hidden,'Ocultar propiedades')
  run('props');expect(!get('#properties').hidden,'Recuperar propiedades')
 })
 await tick()
 return {passed,failures,cases,layouts,availability,menus,ms:Math.round(performance.now()-started)}
}

export async function showCheck(dialog,modal){
 dialog('Diagnóstico de la interfaz','<p>Comprobando menús y recorridos de modelado en un proyecto de prueba…</p>')
 const form=modal.querySelector('form')
 try{
  const result=await window.desktop.checkMenus()
  if(!modal.open||form!==modal.querySelector('form')||!result)return
  const {passed,failures,report}=result
  dialog('Diagnóstico de la interfaz','<p>'+passed+' comprobaciones correctas. Incidencias detectadas · '+failures.length+'</p>'+failures.slice(0,8).map(s=>'<p>'+esc(s)+'</p>').join('')+(report?'<p style="overflow-wrap:anywhere;user-select:text">'+esc(report)+'</p>':''),null,'',580)
 }catch(e){if(form===modal.querySelector('form'))dialog('Diagnóstico de la interfaz','<p>'+esc(e.message)+'</p>')}
}
