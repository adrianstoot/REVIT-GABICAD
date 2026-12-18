// Phase XI: Docked Autonomous Multimodal BIM Copilot Panel (16 Typed Function-Calling Tools +
// Live 3D/2D Vision + Automatic Clash Self-Correction Loop + Gemini / OpenAI / Claude / Ollama / Auto Local).
import {guideAnswer,startGuide,endGuide,guideFollowUp} from './ai-guide.js'
const offers=new WeakMap(),pendingEdit=new WeakMap()
import {esc} from './plan.js'
import {processBIM} from './delivery.js'
import {BIM_TOOLS,runAgentLoop} from './ai-agent.js'
import {detectOllamaBackend,staticPages,resetBackend} from './ollama-direct.js'
import {runLive100Suite} from './ai-bench-ui.js'

const defaultPrompts=[
 '¿Cómo hago un muro curvo en el nivel 1?',
 'Crea un muro de 8 m en Nivel 1',
 'Diseña un núcleo de escalera en U en Nivel 1, añade un muro cortina inclinado 15° en la fachada sur, comprueba colisiones 3D y genera el plano A102.',
 'Toma el control del software y hazme un recorrido guiado por todos los botones y funcionalidades de GABI',
 'Crea un proyecto nuevo de edificio de 16×12 m y 2 plantas completo con MEP y presupuesto',
 '¿Cómo coloco una puerta en un muro?',
 'Revisa las mediciones vinculadas',
 '¿Cómo exporto el presupuesto a Excel?',
 'Diseña una estación depuradora (EDAR) 3D nueva con 2 decantadores circulares, 2 reactores biológicos y edificio SCADA.',
 'Diseña una presa hidráulica de arco 3D nueva de 56 m con aliviadero y embalse.',
 'Diseña una nave industrial logística 3D nueva de 36×20 m con pórticos HEB 240 y 3 muelles de carga.',
 'Diseña una estación ferroviaria 3D nueva con 2 andenes y fachadas diagrid inclinadas 12°.',
 'Relación ventana-muro (WWR) por fachada N/S/E/O',
 'Ejecuta cálculo estructural FEA (ELU)',
 'Comprueba colisiones 3D (BVH)'
]

const providerLabels={
 auto:'Auto ('+BIM_TOOLS.length+' herramientas)',
 gemini:'Gemini 2.5',
 openai:'OpenAI GPT',
 claude:'Claude',
 ollama:'Ollama Local'
}

const defaultModels={
 auto:'local-planner',
 gemini:'gemini-2.5-flash',
 openai:'gpt-4o-mini',
 claude:'claude-sonnet-4-20250514',
 ollama:'gabi-architect:4b'
}

function loadConfig(){
 const isLocalHost=typeof location!=='undefined'&&/^(127\.0\.0\.1|localhost)$/i.test(location.hostname||'')
 const fallbackProv=isLocalHost?'ollama':'auto'
 try{
  const saved=JSON.parse(localStorage.gabiAIConfig||'{}')
  // Old Pages sessions could have been switched to Ollama silently by a probe.
  const legacy=staticPages&&saved.provider==='ollama'&&!saved.endpoint&&!saved.explicitOllama
  const provider=legacy?'auto':saved.provider||fallbackProv
  return {
   provider,
   model:legacy?defaultModels.auto:saved.model||defaultModels[provider],
   explicitOllama:!!saved.explicitOllama,
   apiKey:saved.apiKey||'',
   endpoint:saved.endpoint||'',
   vision:!!saved.vision,
   think:!!saved.think,
   manualAuto:!!saved.manualAuto,
   confirmMassDelete:saved.confirmMassDelete!==false
  }
 }catch{
  return {provider:fallbackProv,model:defaultModels[fallbackProv],apiKey:'',endpoint:'',vision:false,think:false,manualAuto:false,confirmMassDelete:true}
 }
}

function saveConfig(cfg){
 try{localStorage.gabiAIConfig=JSON.stringify(cfg)}catch{}
}

let serverStatus=null
let statusFetched=false
let cfgOpen=false
let busy=false,autoSwitch=null

async function fetchServerStatus(force=false){
 if(statusFetched&&!force)return serverStatus
 statusFetched=true
 const cfg=loadConfig()
 serverStatus=await detectOllamaBackend(cfg.endpoint||'',force)
 return serverStatus
}

function formatTraceStep(st){
 const icon=st.ok?'✓':'⚠'
 const brief=st.note||Object.keys(st.args||{}).join(', ')
 const body=JSON.stringify({args:st.args,result:st.result},null,2)
 return `<details class="aiToolChip ${st.ok?'ok':'err'}"><summary>${icon} <code>${esc(st.name)}</code>${brief?` · <span style="font-weight:400;opacity:.85">${esc(brief)}</span>`:''}</summary><pre>${esc(body.slice(0,1100))}</pre></details>`
}

export function renderAssistantDock(pane,d,S,ctx){
 if(!pane)return
 const getD=()=>ctx.getDoc?.()||d
 const curD=getD()
 S.assistantLog??=curD.assistantLog||[{
  role:'ai',
  at:new Date().toLocaleTimeString('es-ES'),
  provider:'Auto ('+BIM_TOOLS.length+' herramientas)',
  text:`**¿Qué quieres conseguir?**\nPregúntame cómo hacerlo y te guiaré paso a paso. Si me encargas un anteproyecto, puedo preparar el modelo, vincular mediciones y señalar qué queda por revisar.`
 }]
 curD.assistantLog=S.assistantLog
 S.savedPrompts??=curD.savedPrompts||[]
 const cfg=loadConfig()

 pane.innerHTML=`
  <div class="aiHdr">
   <span style="flex:1">Agente BIM</span>
   <span id="aiBadge" style="font-size:10px;padding:1px 6px;border-radius:10px;background:${cfg.provider==='ollama'?'#7048e8':'#1c7ed6'};color:#fff;font-weight:600">${esc(cfg.provider==='ollama'?'GPU '+cfg.model:(providerLabels[cfg.provider]||cfg.provider))}</span>
   <button type="button" id="aiVisionBtn" title="Adjuntar captura 3D/2D (Visión)" style="${cfg.vision?'background:#1c7ed6;color:#fff;border-color:#1c7ed6':''}">📷</button>
   <button type="button" id="aiUndoBtn" title="Deshacer última acción [IA] (Ctrl+Z)">↶</button>
   <button type="button" id="aiCfgBtn" title="Ajustes del Agente, Ollama local y pruebas">⚙</button>
   <button type="button" id="aiCloseBtn" title="Cerrar panel Agente">×</button>
  </div>
  <div id="aiCfg" class="aiCfg" ${cfgOpen?'':'hidden'}>
   <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">
    <button type="button" id="aiDemoBtn" class="standard" title="Ejecutar demostración guiada paso a paso" style="background:#2f9e44;color:#fff;border-color:#2f9e44;font-weight:600">▶ Demo guiada</button>
    <button type="button" id="aiBench100Btn" class="standard" title="Ejecutar 100 pruebas automáticas base">🧪 Test 100</button>
    <button type="button" id="aiBenchSessionBtn" class="standard" title="Pruebas de selección, geometría y órdenes encadenadas">Test Sesión</button>
    <button type="button" id="aiBenchProBtn" class="standard" title="Ejecutar 100 pruebas automáticas PRO (Zoom, CYPE, CTE, 4D, BCF)" style="background:#d9480f;color:#fff;border-color:#d9480f;font-weight:600">🚀 Test PRO</button>
   </div>
   <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><button id="aiReindex" class="standard" type="button" title="Indexa los manuales, el código, los diccionarios y ai/company-kb en el equipo">Reindexar fuentes locales</button><small id="aiIndexStatus" role="status" style="line-height:1.35"></small></div>
   <button id="aiOffice100" type="button" class="standard" title="Abre una sesión de prueba independiente con Ollama local">Visión · 100 proyectos acotados</button>
   <label>Proveedor
    <select id="aiProvider">
     <option value="auto" ${cfg.provider==='auto'?'selected':''}>Agente Autónomo Local (Sin API Key)</option>
     <option value="gemini" ${cfg.provider==='gemini'?'selected':''}>Google Gemini (Cloud + Visión)</option>
     <option value="openai" ${cfg.provider==='openai'?'selected':''}>OpenAI GPT (Cloud + Visión)</option>
     <option value="claude" ${cfg.provider==='claude'?'selected':''}>Anthropic Claude (Cloud + Visión)</option>
     <option value="ollama" ${cfg.provider==='ollama'?'selected':''}>Ollama / LM Studio (100% Local LAN)</option>
    </select>
   </label>
   <label>Modelo <input type="text" id="aiModel" value="${esc(cfg.model)}" placeholder="qwen3.5:4b / gemini-2.5-flash"></label>
   <label>API Key <input type="password" id="aiApiKey" value="${esc(cfg.apiKey)}" placeholder="Opcional si está en env del servidor"></label>
   <label>Endpoint <input type="text" id="aiEndpoint" value="${esc(cfg.endpoint)}" placeholder="Opcional (ej. http://127.0.0.1:11434 o IP LAN)"></label>
   <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
    <button type="button" id="aiProbeOllama" class="standard" style="background:#7048e8;color:#fff;border-color:#7048e8;font-weight:600" title="Detecta Ollama instalado en este PC (http://127.0.0.1:11434) o en el Endpoint indicado">⚡ Detectar Ollama local</button>
    <small style="opacity:.82;line-height:1.25">Auto funciona en este navegador. Para conectar Ollama, autoriza solo el origen de esta página en OLLAMA_ORIGINS y permite la conexión local en el navegador.</small>
   </div>
   <label style="justify-content:flex-start"><input type="checkbox" id="aiThink" ${cfg.think?'checked':''}> Razonamiento profundo (Thinking · más lento)</label>
   <label style="justify-content:flex-start"><input type="checkbox" id="aiConfirmDel" ${cfg.confirmMassDelete?'checked':''}> Confirmar borrados masivos (&gt;10 elem.)</label>
   <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
    <div id="aiSrvInfo" style="font-size:10px;opacity:.82">${BIM_TOOLS.length} herramientas BIM + Obra Civil · Proxy <code>/api/ai/chat</code></div>
    <button type="button" id="aiExportDs" class="standard" style="font-size:10px;padding:1px 6px" title="Exportar ejemplos aprobados con 👍 en JSONL para Fine-Tuning QLoRA">⬇ Dataset JSONL</button>
   </div>
  </div>
  <div id="aiPrompts"></div>
  <div id="aiChat"></div>
  <div id="aiAttachBar" class="aiAttachBar" hidden></div>
  <div id="aiWaiting" role="status" hidden><span>Esperando a Ollama…</span><button id="aiUseAuto" class="standard" type="button">Usar Auto ahora</button></div>
  <div class="aiFoot">
   <input type="file" id="aiFileInp" accept="image/*,.bc3" multiple hidden>
   <button type="button" class="standard" id="aiAttachBtn" title="Adjuntar banco BC3, imagen, captura o plano (también Ctrl+V o arrastrar aquí)">🖼</button>
   <textarea id="aiInput" rows="2" aria-label="Orden para el agente BIM" placeholder="Escribe una orden o pega una imagen…"></textarea>
   <button type="button" class="standard" id="aiSavePrompt" title="Guardar indicación en favoritos">★</button>
   <button type="button" class="standard primary" id="aiSend">Enviar</button>
  </div>
 `

 const chat=pane.querySelector('#aiChat')
 const inp=pane.querySelector('#aiInput')
 const waitBar=pane.querySelector('#aiWaiting')
 waitBar.hidden=!autoSwitch
 pane.querySelector('#aiUseAuto').onclick=()=>{
  if(!autoSwitch)return
  autoSwitch.abort();waitBar.hidden=true
 }
 const promptsEl=pane.querySelector('#aiPrompts')
 const attachBar=pane.querySelector('#aiAttachBar')
 const fileInp=pane.querySelector('#aiFileInp')
 let pendingImages=[],bankFile=null

 const renderAttachBar=()=>{
  if(!attachBar)return
  if(!pendingImages.length&&!bankFile){attachBar.hidden=true;attachBar.innerHTML='';return}
  attachBar.hidden=false
  attachBar.innerHTML=pendingImages.map((im,i)=>`<div class="aiAttachItem" title="${esc(im.name||'Imagen')}"><img src="${im.dataUrl}" alt="${esc(im.name||'Imagen')}"><button type="button" class="aiAttachRm" data-rmimg="${i}" title="Quitar imagen">×</button></div>`).join('')
  if(bankFile){
   const chip=document.createElement('button')
   chip.type='button';chip.className='standard'
   chip.textContent=bankFile.name+'  ×';chip.title='Quitar banco de precios local'
   chip.onclick=()=>{bankFile=null;renderAttachBar()}
   attachBar.prepend(chip)
  }
  attachBar.querySelectorAll('[data-rmimg]').forEach(b=>{
   b.onclick=()=>{pendingImages.splice(Number(b.dataset.rmimg),1);renderAttachBar()}
  })
 }

 const downscaleImageFile=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onerror=()=>reject(new Error('No se pudo leer la imagen'))
  reader.onload=()=>{
   const img=new Image()
   img.onerror=()=>resolve({name:file.name||'imagen.jpg',dataUrl:String(reader.result||'')})
   img.onload=()=>{
    try{
     if(Math.max(img.width,img.height)<=2200&&file.size<2600000&&/image\/(jpeg|png|webp)/.test(file.type))return resolve({name:file.name,dataUrl:String(reader.result)})
     const maxDim=2048
     const scale=Math.min(1,maxDim/Math.max(1,img.width,img.height))
     const c=document.createElement('canvas')
     c.width=Math.max(32,Math.round(img.width*scale))
     c.height=Math.max(32,Math.round(img.height*scale))
     const g=c.getContext('2d')
     g.fillStyle='#ffffff';g.fillRect(0,0,c.width,c.height)
     g.drawImage(img,0,0,c.width,c.height)
     resolve({name:file.name||'imagen.jpg',dataUrl:c.toDataURL('image/jpeg',0.85)})
    }catch{
     resolve({name:file.name||'imagen.jpg',dataUrl:String(reader.result||'')})
    }
   }
   img.src=String(reader.result||'')
  }
  reader.readAsDataURL(file)
 })

 const attachFiles=async files=>{
  const file=[...(files||[])].find(f=>/\.bc3$/i.test(f.name))
  if(file){
   if(file.size>48*1024*1024)return ctx.toast('Selecciona un banco de hasta 48 MiB.')
   bankFile=file;renderAttachBar()
   if(!pane.querySelector('#aiInput').value.trim())pane.querySelector('#aiInput').value='Previsualiza el banco BC3'
   return ctx.toast('Banco BC3 adjunto para uso local.')
  }
  const list=[...(files||[])].filter(f=>f&&(!f.type||f.type.startsWith('image/')))
  if(!list.length)return ctx.toast('Selecciona archivos de imagen (PNG, JPG, WebP…).')
  for(const f of list.slice(0,Math.max(0,4-pendingImages.length))){
   try{
    const item=await downscaleImageFile(f)
    if(item.dataUrl.startsWith('data:image/'))pendingImages.push(item)
   }catch{}
  }
  renderAttachBar()
  ctx.toast(`${pendingImages.length} imagen(es) adjunta(s) al Agente BIM (listas para enviar).`)
 }

 pane.querySelector('#aiAttachBtn').onclick=()=>fileInp.click()
 fileInp.onchange=async()=>{await attachFiles(fileInp.files);fileInp.value=''}
 pane.onpaste=async e=>{
  const items=[...(e.clipboardData?.items||[])].filter(it=>it.type?.startsWith('image/'))
  if(!items.length)return
  e.preventDefault()
  const files=items.map(it=>it.getAsFile()).filter(Boolean)
  await attachFiles(files)
 }
 pane.ondragover=e=>{
  if([...(e.dataTransfer?.types||[])].includes('Files')){e.preventDefault();pane.classList.add('dragOver')}
 }
 pane.ondragleave=()=>pane.classList.remove('dragOver')
 pane.ondrop=async e=>{
  pane.classList.remove('dragOver')
  if(!e.dataTransfer?.files?.length)return
  e.preventDefault()
  e.stopPropagation()
  await attachFiles(e.dataTransfer.files)
 }

 const renderPrompts=()=>{
  const all=[...defaultPrompts,...S.savedPrompts]
  promptsEl.innerHTML=all.map(p=>`<button type="button" class="standard" data-aip="${esc(p)}" style="font-size:10.5px;padding:2px 6px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(p)}">${esc(p.length>46?p.slice(0,45)+'…':p)}</button>`).join('')
  promptsEl.querySelectorAll('[data-aip]').forEach(b=>{b.onclick=()=>exec(b.dataset.aip,true)})
 }

 const renderChat=()=>{
  chat.innerHTML=S.assistantLog.map((m,idx)=>{
   const traceHtml=m.trace?.length?`<div class="aiTrace">${m.trace.map(formatTraceStep).join('')}</div>`:''
   const userImgsHtml=m.userImages?.length?`<div class="aiUserImgs">${m.userImages.map(u=>`<img src="${u}" alt="Imagen adjunta">`).join('')}</div>`:''
   const imgHtml=m.visionImage&&!m.userImages?.length?`<img class="aiVisionThumb" src="${m.visionImage}" alt="Captura visual BIM">`:''
   const safeText=esc(m.text).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>')
   const offer=offers.get(S)
   const answers=m===offer?.message&&offer.doc===getD()&&idx===S.assistantLog.length-1?'<div class="guideAnswer"><button type="button" data-guide-answer="Sí">'+(offer.drawing?'Sí, proyecto nuevo':'Sí, guíame')+'</button><button type="button" data-guide-answer="No">No, gracias</button></div>':''
   const saveBtn=!m.isGuide&&m.role==='ai'&&m.trace?.length?`<button type="button" class="standard" data-aisaveex="${idx}" style="margin-top:5px;font-size:10px;padding:1px 6px;${m.savedEx?'background:#2f9e44;color:#fff;border-color:#2f9e44':''}" title="Guardar este ejemplo en training-dataset.jsonl para futuro Fine-Tuning QLoRA">${m.savedEx?'✓ Guardado en dataset':'👍 Guardar para entrenamiento'}</button>`:''
   return `<div class="aiBubble ${m.role==='user'?'user':'ai'}">
    <div style="font-size:10px;opacity:.72">${m.role==='user'?'Tú':'✨ [IA] '+esc(m.provider||'Agente GABI 2027')} · ${esc(m.at)}</div>
    ${traceHtml}
    <div style="white-space:pre-wrap;margin-top:2px">${safeText}</div>
    ${answers}${userImgsHtml}${imgHtml}${saveBtn}
   </div>`
  }).join('')
  chat.querySelectorAll('[data-guide-answer]').forEach(b=>b.onclick=()=>exec(b.dataset.guideAnswer,true))
  chat.querySelectorAll('[data-aisaveex]').forEach(btn=>{
   btn.onclick=async()=>{
    const idx=Number(btn.dataset.aisaveex)
    const msg=S.assistantLog[idx],prevUser=S.assistantLog[idx-1]
    if(!msg)return
    const rec={ts:new Date().toISOString(),provider:loadConfig().provider,model:loadConfig().model,prompt:prevUser?.text||'',trace:msg.trace||[],reply:msg.text||''}
    try{
     const list=JSON.parse(localStorage.gabiTrainingDataset||'[]');list.push(rec);localStorage.gabiTrainingDataset=JSON.stringify(list)
    }catch{}
    if(!staticPages&&serverStatus?.mode==='proxy'){
     try{await fetch('/api/ai/dataset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(rec)})}catch{}
    }
    msg.savedEx=true;renderChat();ctx.toast('Ejemplo guardado en la biblioteca local del navegador.')
   }
  })
  chat.scrollTop=chat.scrollHeight
 }

 const exec=async(q,fromButton=false,opts={})=>{
  const attached=opts.resumeDrawing?[opts.resumeDrawing]:opts.visionInput?[opts.visionInput]:pendingImages.map(im=>im.dataUrl)
  const text=String(q||'').trim()||(attached.length?'Analiza la imagen adjunta y aplica la acción BIM correspondiente.':'')
  if(!text||busy)return null
  const pending=pendingEdit.get(S)
  pendingEdit.delete(S)
  const offer=offers.get(S),answer=!opts.isolated&&!attached.length?guideAnswer(text):null
  offers.delete(S)
  const follow=!attached.length&&!opts.isolated&&guideFollowUp(text)
  if(follow){
   const at=new Date().toLocaleTimeString('es-ES')
   S.assistantLog.push({role:'user',text,at},{role:'ai',text:follow,at,provider:'Guía local'})
   renderChat();return {ok:true,reply:follow,trace:[]}
  }
  endGuide()
  if(answer!==null&&offer&&offer.message===S.assistantLog.at(-1)){
   if(offer.drawing&&answer&&offer.doc===getD()){
    if(loadConfig().provider!=='ollama'||loadConfig().endpoint)return ctx.toast('Selecciona Ollama local para usar el plano.')
    return exec(offer.prompt+' en un proyecto nuevo',true,{resumeDrawing:offer.drawing,isolated:true})
   }
   const reply=offer.doc!==getD()?'Has cambiado de proyecto. Vuelve a preguntar en el actual.':answer?startGuide(offer.goal,{...ctx,S,getDoc:getD}):'De acuerdo. Puedes seguir trabajando.'
   const at=new Date().toLocaleTimeString('es-ES')
   S.assistantLog.push({role:'user',text,at},{role:'ai',text:reply,at,provider:'Guía local'})
   getD().assistantLog=S.assistantLog;renderChat()
   return {ok:true,reply,trace:[]}
  }
  pendingImages=[];renderAttachBar()
  busy=true
  const liveCfg=opts.visionInput?{provider:'ollama',model:loadConfig().provider==='ollama'?loadConfig().model:'gabi-architect:4b',vision:false,think:false}:loadConfig()
  const turn=ctx.agentTurn?.()
  if(staticPages&&liveCfg.provider==='ollama'&&!attached.length&&!opts.isolated){
   autoSwitch=new AbortController()
   liveCfg.autoSignal=autoSwitch.signal
   waitBar.hidden=false
  }
  const doneWaiting=()=>{
   autoSwitch=null
   const bar=pane.querySelector('#aiWaiting')
   if(bar)bar.hidden=true
  }
  const at=new Date().toLocaleTimeString('es-ES')
  const history=opts.isolated?[]:S.assistantLog.slice(-6).map(m=>({role:m.role==='user'?'user':'assistant',text:m.text||'',tools:(m.trace||[]).map(t=>t.name)}))
  if(opts.isolated&&S.assistantLog.length>24)S.assistantLog.splice(0,S.assistantLog.length-24)
  S.assistantLog.push({role:'user',at,text,userImages:attached.length?attached:undefined})
  const liveMsg={role:'ai',at,provider:providerLabels[liveCfg.provider]||liveCfg.provider,text:'Pensando y ejecutando herramientas BIM…',trace:[],visionImage:null}
  S.assistantLog.push(liveMsg)
  renderChat()
  let outRes=null
  try{
   const res=await runAgentLoop({
    prompt:text,
    config:liveCfg,
    userImages:attached,
    history,
    ctx:{
     ...ctx,...turn,D:getD(),S,config:liveCfg,bankFile:opts.isolated?null:bankFile,pendingEdit:!opts.isolated&&!attached.length&&pending?.message===S.assistantLog.at(-3)?pending:undefined,
     ...(opts.visionInput?{dryExport:true,saveBlob:(data,name)=>opts.files.push({data,name})}:opts.dryExport?{dryExport:true,saveBlob:(b,n)=>({drySaved:n,size:b?.length||b?.byteLength||0})}:{}),
     confirmDelete:n=>window.confirm('Eliminar '+n+' elementos junto con sus dependencias. ¿Continuar?')
    },
    onStep:step=>{
     if(step.name!=='capture_viewport_image')doneWaiting()
     liveMsg.trace.push(step)
     renderChat()
    }
   })
   outRes=res
   if(res.clarification&&!opts.isolated)pendingEdit.set(S,{...res.clarification,message:liveMsg,doc:getD()})
   if((res.guideGoal||res.offerDrawing)&&(!turn||turn.getDoc()===getD())){
    liveMsg.isGuide=true
    offers.set(S,{message:liveMsg,doc:getD(),goal:res.guideGoal,drawing:res.offerDrawing?attached[0]:null,prompt:text})
   }
   liveMsg.text=res.reply||'Operación completada.'
   liveMsg.provider=res.providerUsed||liveMsg.provider
   if(res.visionImage&&!attached.length)liveMsg.visionImage=res.visionImage
   if(!turn||turn.getDoc()===getD())getD().assistantLog=S.assistantLog
  }catch(err){
   outRes={ok:false,reply:'Error interno del Agente BIM: '+(err?.message||String(err)),trace:liveMsg.trace}
   liveMsg.text=outRes.reply
  }finally{
   doneWaiting()
   busy=false
   turn?.finish()
   renderChat()
   if(outRes?.fallbackLocal&&loadConfig().provider==='ollama'){
    provSel.value='auto';modInp.value=defaultModels.auto;persistCfg(false)
    applyBackendStatus({providers:{}},false)
    ctx.toast(liveCfg.autoSignal?.aborted?'Se ha cambiado a Auto.':'Ollama no responde. Se ha activado Auto en el navegador.')
   }
   if(fromButton&&document.activeElement===inp)inp.blur()
  }
  return outRes
 }

 const send=fromButton=>{
  if(busy)return ctx.toast('Hay una operación en curso. Tu mensaje sigue en el cuadro de texto.')
  const v=inp.value
  if(!v.trim()&&!pendingImages.length)return
  inp.value=''
  exec(v,fromButton)
 }
 pane.querySelector('#aiSend').onclick=()=>send(true)
 inp.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();e.stopPropagation();send(false)}}
 pane.querySelector('#aiSavePrompt').onclick=()=>{
  const v=inp.value.trim()
  if(!v)return ctx.toast('Escribe primero una orden en la caja de texto para guardarla.')
  if(!S.savedPrompts.includes(v)){S.savedPrompts.push(v);getD().savedPrompts=S.savedPrompts;renderPrompts();ctx.toast('Indicación guardada en la biblioteca del Agente.')}
 }
 pane.querySelector('#aiCloseBtn').onclick=()=>{endGuide();S.showAI=false;ctx.arrangeDock?.();ctx.top?.();ctx.world?.resize?.()}
 pane.querySelector('#aiUndoBtn').onclick=()=>{if(!busy)ctx.agentUndo?.()}
 pane.querySelector('#aiVisionBtn').onclick=()=>{
  const c=loadConfig();c.vision=!c.vision;saveConfig(c)
  const b=pane.querySelector('#aiVisionBtn')
  b.style.background=c.vision?'#1c7ed6':'';b.style.color=c.vision?'#fff':''
  ctx.toast(c.vision?'Modo Visión 3D/2D activado: el Agente verá capturas de tu modelo.':'Modo Visión 3D/2D desactivado.')
 }
 pane.querySelector('#aiCfgBtn').onclick=()=>{
  cfgOpen=!cfgOpen
  pane.querySelector('#aiCfg').hidden=!cfgOpen
 }

 const provSel=pane.querySelector('#aiProvider')
 const modInp=pane.querySelector('#aiModel')
 const keyInp=pane.querySelector('#aiApiKey')
 const endInp=pane.querySelector('#aiEndpoint')
 const thkChk=pane.querySelector('#aiThink')
 const delChk=pane.querySelector('#aiConfirmDel')
 const persistCfg=(userPickedProvider=false)=>{
  const prev=loadConfig()
  const next={
   provider:provSel.value,explicitOllama:provSel.value==='ollama',
   model:modInp.value.trim()||defaultModels[provSel.value],
   apiKey:keyInp.value.trim(),
   endpoint:endInp.value.trim(),
   vision:prev.vision,
   think:!!thkChk?.checked,
   manualAuto:userPickedProvider?(provSel.value==='auto'):(provSel.value==='auto'?prev.manualAuto:false),
   confirmMassDelete:delChk.checked
  }
  if(prev.endpoint!==next.endpoint)resetBackend()
  saveConfig(next)
  pane.querySelector('#aiBadge').textContent=next.provider==='ollama'?`GPU ${next.model}`:(providerLabels[next.provider]||next.provider)
  pane.querySelector('#aiBadge').style.background=next.provider==='ollama'?'#7048e8':'#1c7ed6'
 }
 provSel.onchange=()=>{modInp.value=defaultModels[provSel.value]||'';persistCfg(true)}
 modInp.onchange=keyInp.onchange=endInp.onchange=thkChk.onchange=delChk.onchange=()=>persistCfg(false)

 let demoRunning=false
 const sleep=ms=>new Promise(r=>setTimeout(r,ms))
 const runLiveDemo=async(fast=false)=>{
  if(demoRunning||busy)return
  demoRunning=true
  const demoBtn=pane.querySelector('#aiDemoBtn')
  const prevVision=loadConfig().vision
  if(demoBtn){demoBtn.disabled=true;demoBtn.textContent='⏳ En vivo'}
  try{
   const wait=ms=>sleep(fast?Math.min(180,ms):ms)
   ctx.switchView?.('three');S.style='Realista';ctx.refresh?.()
   await wait(500)
   const c=loadConfig();c.vision=true;saveConfig(c)
   const vb=pane.querySelector('#aiVisionBtn')
   if(vb){vb.style.background='#1c7ed6';vb.style.color='#fff'}
   ctx.toast('Demo en directo: 📷 Visión 3D activada + Agente BIM Autónomo.')
   const demoSteps=[
    'Relación ventana-muro (WWR) por fachada N/S/E/O',
    'Diseña un núcleo de escalera en U en Nivel 1, añade un muro cortina inclinado 15° en la fachada sur, comprueba colisiones 3D y genera el plano A102.',
    'Ejecuta cálculo estructural FEA (ELU)'
   ]
   for(let si=0;si<demoSteps.length;si++){
    const txt=demoSteps[si]
    inp.value=''
    const words=txt.split(' ')
    for(const w of words){
     inp.value=(inp.value?inp.value+' ':'')+w
     await wait(55)
    }
    await wait(350)
    inp.value=''
    await exec(txt,true)
    if(si===1){
     await wait(1400)
     ctx.switchView?.('three');S.style='Realista';ctx.refresh?.()
     await wait(500)
    }else{
     await wait(800)
    }
   }
   const firstChip=chat.querySelector('.aiToolChip summary')
   const createChip=[...chat.querySelectorAll('.aiToolChip')].find(el=>el.textContent.includes('create_elements'))
   if(createChip)createChip.open=true
   else if(firstChip?.parentElement)firstChip.parentElement.open=true
   ctx.toast('Demostración en vivo del Agente BIM completada.')
  }finally{
   const restoreCfg=loadConfig();restoreCfg.vision=prevVision;saveConfig(restoreCfg)
   const vb=pane.querySelector('#aiVisionBtn')
   if(vb){vb.style.background=prevVision?'#1c7ed6':'';vb.style.color=prevVision?'#fff':''}
   demoRunning=false
   if(demoBtn){demoBtn.disabled=false;demoBtn.textContent='▶ Demo'}
  }
 }
 pane.querySelector('#aiReindex').onclick=async ev=>{
  const btn=ev.currentTarget,info=pane.querySelector('#aiIndexStatus')
  btn.disabled=true
  info.textContent='Leyendo fuentes y calculando vectores…'
  try{
   const {index}=await processBIM({op:'rag',action:'reindex'})
   info.textContent=index.count.toLocaleString('es-ES')+' fragmentos · '+index.model
   info.title=Object.entries(index.sources).map(([k,n])=>k+' · '+n).join('\n')
  }catch(e){info.textContent=e.message}
  finally{btn.disabled=false}
 }
 pane.querySelector('#aiOffice100').onclick=()=>window.open('?agent=office100','_blank','noopener')
 pane.querySelector('#aiDemoBtn').onclick=()=>runLiveDemo(false)
 const runLive100=async(suite='base100')=>{
  if(demoRunning||busy)return null
  const btn=pane.querySelector(suite==='office100'?'#aiOffice100':suite==='session'?'#aiBenchSessionBtn':suite==='pro100'?'#aiBenchProBtn':'#aiBench100Btn')
  const origTxt=btn?.textContent||''
  if(btn){btn.disabled=true;btn.textContent=suite==='session'?'Sesión…':'100…'}
  try{
   await fetchServerStatus()
   return await runLive100Suite({
    suite,
    runPrompt:(q,opts)=>exec(q,true,opts),
    ctx:{...ctx,D:getD(),S},
    getConfig:loadConfig
   })
  }finally{
   if(btn){btn.disabled=false;btn.textContent=origTxt}
  }
 }
 pane.querySelector('#aiBench100Btn').onclick=()=>runLive100('base100')
 pane.querySelector('#aiBenchSessionBtn').onclick=()=>runLive100('session')
 pane.querySelector('#aiBenchProBtn').onclick=()=>runLive100('pro100')

 pane.querySelector('#aiExportDs').onclick=()=>{
  try{
   const list=JSON.parse(localStorage.gabiTrainingDataset||'[]')
   const jsonl=list.map(r=>JSON.stringify(r)).join('\n')+(list.length?'\n':'')
   if(jsonl){ctx.saveBlob?.(jsonl,'gabi-qlora-dataset.jsonl','application/x-ndjson');ctx.toast(`Dataset QLoRA exportado (${list.length} ejemplos).`)}
   else if(typeof location!=='undefined'&&['http:','https:'].includes(location.protocol)){window.open('/api/ai/dataset','_blank')}
   else ctx.toast('Pulsa 👍 en alguna respuesta del Agente primero para grabar ejemplos de entrenamiento.')
  }catch{ctx.toast('No se pudo exportar el dataset.')}
 }
 const applyBackendStatus=(st,interactive=false)=>{
  const el=pane.querySelector('#aiSrvInfo')
  if(!el||!st?.providers)return
  const ready=[]
  const curCfg=loadConfig()
  const badge=pane.querySelector('#aiBadge')
  if(st.providers.ollamaOnline){
   const models=st.providers.ollamaModels||[]
   const bestModel=st.bestModel||models.find(m=>m.startsWith('gabi-architect'))||models[0]||'gabi-architect:4b'
   ready.push(st.mode==='direct'?`Ollama Directo ✓ (${bestModel})`:`Ollama GPU ✓ (${bestModel})`)
   if(interactive||(!staticPages&&curCfg.provider==='auto'&&!curCfg.manualAuto&&!curCfg.endpoint)||(curCfg.provider==='ollama'&&!models.includes(curCfg.model)&&bestModel)){
    provSel.value='ollama';modInp.value=bestModel;persistCfg(false)
    pane.querySelector('#aiGpuBtn')?.remove()
    if(interactive)ctx.toast(`Ollama detectado en tu PC (${st.baseUrl||'proxy'}) · Modelo activo: ${bestModel}`)
   }else if(badge&&(curCfg.provider==='auto'||(curCfg.provider==='ollama'&&bestModel.startsWith('gabi-architect')&&!curCfg.model.startsWith('gabi-architect')))&&!pane.querySelector('#aiGpuBtn')){
    const btn=document.createElement('button')
    btn.type='button';btn.id='aiGpuBtn';btn.title=`Activar modelo experto en tu GPU (${bestModel})`
    btn.style.cssText='background:#7048e8;color:#fff;border-color:#7048e8;font-weight:700'
    btn.textContent='⚡ GPU'
    btn.onclick=()=>{
     provSel.value='ollama';modInp.value=bestModel;persistCfg(false)
     btn.remove();ctx.toast(`Experto BIM local activado en tu GPU: ${bestModel}.`)
    }
    badge.before(btn)
   }
  }else{
   if(curCfg.provider==='ollama'&&!curCfg.endpoint){
    provSel.value='auto';modInp.value='local-planner';persistCfg(false)
   }
   if(badge&&!pane.querySelector('#aiGpuBtn')){
    const btn=document.createElement('button')
    btn.type='button';btn.id='aiGpuBtn'
    btn.title='Conectar con Ollama instalado en tu PC (pulsa Permitir si Edge/Chrome pide permiso de red local)'
    btn.style.cssText='background:#7048e8;color:#fff;border-color:#7048e8;font-weight:700;font-size:10px;padding:1px 6px'
    btn.textContent='⚡ Ollama'
    btn.onclick=async()=>{
     btn.disabled=true;btn.textContent='Conectando…'
     try{
      const nextSt=await fetchServerStatus(true)
      applyBackendStatus(nextSt,true)
     }finally{
      if(btn.isConnected){btn.disabled=false;btn.textContent='⚡ Ollama'}
     }
    }
    badge.before(btn)
   }
   if(interactive){
    const msg='Comprueba que Ollama está abierto y que este sitio tiene permiso de acceso al equipo local. Auto funciona sin servidor.'
    ready.push(msg);ctx.toast(msg)
   }
  }
  if(st.providers.gemini)ready.push('Gemini ✓')
  if(st.providers.openai)ready.push('OpenAI ✓')
  if(st.providers.claude)ready.push('Claude ✓')
  el.textContent=`${BIM_TOOLS.length} herramientas · ${ready.length?ready.join(', '):'Modo Auto Local (sin servidor)'}`+(st.datasetCount?` · ${st.datasetCount} ej. QLoRA`:'')
 }
 pane.querySelector('#aiProbeOllama').onclick=async ev=>{
  const b=ev.currentTarget
  b.disabled=true;b.textContent='Buscando Ollama…'
  try{
   const st=await fetchServerStatus(true)
   applyBackendStatus(st,true)
  }finally{
   b.disabled=false;b.textContent='⚡ Detectar Ollama local'
  }
 }
 if(staticPages&&cfg.provider!=='ollama')applyBackendStatus({providers:{}})
 else fetchServerStatus().then(st=>{if(loadConfig().provider===cfg.provider)applyBackendStatus(st,false)})

 renderPrompts()
 renderChat()
 return {runLiveDemo,runLive100}
}

// Entrypoint invoked by ✨ Assistant button or `AI` shortcut — toggles the non-blocking docked Copilot Panel!
export function openAssistant(d,S,ctx,forceOpen=false,autoDemo=false,fastDemo=false,autoBench100=false){
 S.showAI=forceOpen?true:!S.showAI
 ctx.arrangeDock?.()
 ctx.top?.()
 if(S.showAI){
  const ctrl=renderAssistantDock(document.getElementById('aiPane'),d,S,ctx)
  ctx.world?.resize?.()
  if(autoBench100)setTimeout(()=>ctrl?.runLive100?.(autoBench100===true?'base100':autoBench100),650)
  else if(autoDemo)ctrl?.runLiveDemo?.(fastDemo)
 }
}
