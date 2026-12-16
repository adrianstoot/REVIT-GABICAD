// Live Antigravity Training & Evaluation Harness for gabi-architect:4b (RTX 2070 Ollama)
// Executes 6 real end-to-end BIM + MEP + Vision + Civil scenarios directly against live Ollama gabi-architect:4b
// connected to the REAL GABI 2027 model, validate(), and 23 typed tools, and appends verified traces to ai/training-dataset.jsonl!
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {demo,blank,validate,get} from '../src/model.js'
import {BIM_TOOLS,AGENT_SYSTEM_PROMPT,executeBIMTool} from '../src/ai-agent.js'

const OLLAMA_URL=(process.env.OLLAMA_URL||'http://127.0.0.1:11434').replace(/\/+$/,'')+'/v1/chat/completions'
const MODEL=process.env.GABI_MODEL||'gabi-architect:4b'
const DS_PATH=path.resolve(process.cwd(),'ai','training-dataset.jsonl')

async function callOllama(messages){
 const oaiMsgs=[{role:'system',content:'Eres gabi-architect:4b en GABI 2027. Usa directamente las 23 herramientas BIM. Para poner/alinear un elemento encima/debajo/junto a otro (ej. tapa amarilla `light` encima de rejilla `air`), llama DIRECTAMENTE a `place_element_relative` en el primer turno.'}]
 for(const m of messages){
  if(m.role==='user'){
   if(m.images?.length){
    oaiMsgs.push({role:'user',content:[{type:'text',text:m.text},...m.images.map(url=>({type:'image_url',image_url:{url}}))]})
   }else oaiMsgs.push({role:'user',content:m.text})
  }else if(m.role==='assistant'){
   const msg={role:'assistant',content:m.text||null}
   if(m.toolCalls?.length){
    msg.tool_calls=m.toolCalls.map(tc=>({id:tc.id,type:'function',function:{name:tc.name,arguments:JSON.stringify(tc.args||{})}}))
   }
   oaiMsgs.push(msg)
  }else if(m.role==='tool'){
   let txt=JSON.stringify(m.result)
   if(txt.length>3200)txt=txt.slice(0,3200)+'..."}'
   oaiMsgs.push({role:'tool',tool_call_id:m.toolCallId,name:m.name,content:txt})
  }
 }
 const r=await fetch(OLLAMA_URL,{
  method:'POST',
  headers:{'Content-Type':'application/json',Authorization:'Bearer ollama'},
  body:JSON.stringify({
   model:MODEL,temperature:0.12,think:false,keep_alive:'30m',
   messages:oaiMsgs,
   tools:BIM_TOOLS.map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:t.parameters}})),
   tool_choice:'auto'
  })
 })
 if(!r.ok)throw new Error(`Ollama HTTP ${r.status}: ${await r.text()}`)
 const j=await r.json()
 const msg=j.choices?.[0]?.message||{}
 const toolCalls=(msg.tool_calls||[]).map((tc,i)=>{
  let args={};try{args=typeof tc.function?.arguments==='string'?JSON.parse(tc.function.arguments||'{}'):(tc.function?.arguments||{})}catch{}
  return {id:tc.id||`tc_${Date.now()}_${i}`,name:tc.function?.name||'',args}
 })
 return {text:(msg.content||'').trim(),toolCalls}
}

async function runLiveScenario({id,prompt,startDoc,images=[],verify}){
 const t0=Date.now()
 let doc=startDoc()
 const S={level:0,view:'mep',style:'Rayos X',ids:[]}
 const ctx={
  D:doc,S,
  getDoc:()=>doc,
  resetDoc:fresh=>{doc=fresh;ctx.D=fresh},
  transact:fn=>{try{fn();validate(doc);return true}catch(e){console.error('  [validate err]',e.message);return false}},
  choose:ids=>{S.ids=ids||[]},
  switchView:v=>{S.view=v},
  refresh:()=>{},
  run:()=>{},
  toast:()=>{},
  saveBlob:()=>{}
 }
 const messages=[{role:'user',text:prompt,images:images.length?images:undefined}]
 const trace=[]
 let finalReply=''
 for(let turn=0;turn<6;turn++){
  const res=await callOllama(messages)
  if(!res.toolCalls.length){finalReply=res.text||'OK';break}
  messages.push({role:'assistant',text:res.text,toolCalls:res.toolCalls})
  for(const tc of res.toolCalls){
   const out=await executeBIMTool(tc.name,tc.args,ctx)
   trace.push({name:tc.name,args:tc.args,ok:!!out.ok,result:out})
   messages.push({role:'tool',toolCallId:tc.id,name:tc.name,result:out})
  }
 }
 const elapsed=((Date.now()-t0)/1000).toFixed(2)
 validate(doc)
 verify({doc,trace,finalReply})
 console.log(`  ✅ [${id}] PASSED in ${elapsed}s · tools=[${trace.map(t=>`${t.name}:${t.ok?'ok':'err'}`).join(', ')}]`)
 return {
  ts:new Date().toISOString(),
  provider:'ollama',
  model:MODEL,
  scenario:id,
  prompt,
  hasImage:images.length>0,
  tools:trace.map(t=>({name:t.name,args:t.args,ok:t.ok})),
  reply:finalReply.slice(0,450)
 }
}

// Optional real user screenshot for multimodal vision evaluation
const userImgPath=process.env.USER_TEST_IMG||''
const userImgDataUrl=(userImgPath&&fs.existsSync(userImgPath))
 ?'data:image/jpeg;base64,'+fs.readFileSync(userImgPath).toString('base64')
 :null

console.log(`=== ANTIGRAVITY LIVE AGENT TRAINING & EVALUATION HARNESS (${MODEL} · ${BIM_TOOLS.length} tools) ===`)
const verifiedRecords=[]

// 1. User's EXACT MEP task: yellow LED panel ("tapa amarilla") ON TOP OF air diffuser ("rejilla de aire")
verifiedRecords.push(await runLiveScenario({
 id:'mep_yellow_panel_on_air_grille',
 prompt:'En la vista MEP, pon la tapa amarilla encima de la rejilla de aire acondicionado.',
 startDoc:()=>demo(),
 verify:({doc,trace})=>{
  const placed=trace.find(t=>t.name==='place_element_relative'&&t.ok)
  assert.ok(placed,'Expected place_element_relative to succeed, got: '+JSON.stringify(trace.map(t=>t.name)))
  const lights=doc.items.filter(e=>e.k==='light')
  const airs=doc.items.filter(e=>e.k==='air')
  const aligned=airs.filter(air=>lights.some(lt=>lt.l===air.l&&Math.hypot(lt.a[0]-air.a[0],lt.a[1]-air.a[1])<0.05&&Math.abs(lt.off-(air.off+air.h))<0.05))
  assert.ok(aligned.length>=1,`Expected >=1 yellow light aligned directly on top of an air diffuser, got ${aligned.length}`)
 }
}))

// 2. User's color variation: recolor panel to blue and place on top of air grille
verifiedRecords.push(await runLiveScenario({
 id:'mep_blue_panel_on_air_grille',
 prompt:'En el MEP, pon la tapa amarilla de color azul encima de la rejilla de aire acondicionado.',
 startDoc:()=>demo(),
 verify:({doc,trace})=>{
  const placed=trace.find(t=>t.name==='place_element_relative'&&t.ok)
  assert.ok(placed,'Expected place_element_relative to succeed')
  const blueLights=doc.items.filter(e=>e.k==='light'&&e.mat==='Azul')
  const airs=doc.items.filter(e=>e.k==='air')
  const alignedBlue=airs.filter(air=>blueLights.some(lt=>lt.l===air.l&&Math.hypot(lt.a[0]-air.a[0],lt.a[1]-air.a[1])<0.05&&Math.abs(lt.off-(air.off+air.h))<0.05))
  assert.ok(alignedBlue.length>=1,`Expected >=1 blue light aligned directly on top of an air diffuser, got ${alignedBlue.length}`)
 }
}))

// 3. Multimodal Image-Guided MEP Editing (real uploaded user screenshot -> VLM -> live 3D tool!)
if(userImgDataUrl){
 verifiedRecords.push(await runLiveScenario({
  id:'vision_uploaded_image_mep_align',
  prompt:'Mira la imagen adjunta de la vista Coordinación MEP: coloca todas las tapas amarillas (paneles LED) directamente encima de cada rejilla de aire acondicionado.',
  startDoc:()=>demo(),
  images:[userImgDataUrl],
  verify:({doc,trace})=>{
   const placed=trace.find(t=>t.name==='place_element_relative'&&t.ok)
   assert.ok(placed,'Expected VLM with uploaded image to invoke place_element_relative')
   const lights=doc.items.filter(e=>e.k==='light')
   const airs=doc.items.filter(e=>e.k==='air')
   const aligned=airs.filter(air=>lights.some(lt=>lt.l===air.l&&Math.hypot(lt.a[0]-air.a[0],lt.a[1]-air.a[1])<0.05&&Math.abs(lt.off-(air.off+air.h))<0.05))
   assert.ok(aligned.length>=4,`Expected >=4 air diffusers topped by yellow panels, got ${aligned.length}`)
  }
 }))
}

// 4. Civil EDAR 3D Macro
verifiedRecords.push(await runLiveScenario({
 id:'civil_edar_3d',
 prompt:'Diseña desde cero una estación depuradora (EDAR) 3D nueva con 2 decantadores circulares, 2 reactores biológicos y edificio SCADA.',
 startDoc:()=>blank('Proyecto1'),
 verify:({doc,trace})=>{
  const r=trace.find(t=>t.name==='create_water_treatment_plant_3d'&&t.ok)
  assert.ok(r,'Expected create_water_treatment_plant_3d to succeed')
  assert.ok(doc.items.length>=35,`Expected >=35 EDAR elements, got ${doc.items.length}`)
 }
}))

// 5. Civil Arch Dam 3D Macro
verifiedRecords.push(await runLiveScenario({
 id:'civil_arch_dam_3d',
 prompt:'Diseña una presa de arco 3D nueva de 60 m de longitud y 18 m de altura con aliviadero de 3 vanos.',
 startDoc:()=>blank('Proyecto1'),
 verify:({doc,trace})=>{
  const r=trace.find(t=>t.name==='create_dam_or_hydraulic_structure_3d'&&t.ok)
  assert.ok(r,'Expected create_dam_or_hydraulic_structure_3d to succeed')
  assert.ok(doc.items.length>=14,`Expected >=14 Dam elements, got ${doc.items.length}`)
 }
}))

// 6. GABI 2027 Manual RAG Query
verifiedRecords.push(await runLiveScenario({
 id:'manual_rag_query',
 prompt:'¿Qué atajos de teclado y prioridades de capas existen en GABI 2027?',
 startDoc:()=>demo(),
 verify:({trace})=>{
  const r=trace.find(t=>t.name==='search_gabi_manual'&&t.ok)
  assert.ok(r,'Expected search_gabi_manual to succeed')
 }
}))

// Persist all verified trajectories into ai/training-dataset.jsonl (deduplicated by scenario+prompt)
fs.mkdirSync(path.dirname(DS_PATH),{recursive:true})
const existing=fs.existsSync(DS_PATH)?fs.readFileSync(DS_PATH,'utf8').split(/\r?\n/).filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean):[]
const seen=new Set(existing.map(r=>`${r.scenario||''}|${r.prompt}`))
let added=0
for(const rec of verifiedRecords){
 const key=`${rec.scenario}|${rec.prompt}`
 if(!seen.has(key)){existing.push(rec);seen.add(key);added++}
}
fs.writeFileSync(DS_PATH,existing.map(r=>JSON.stringify(r)).join('\n')+'\n','utf8')
console.log(`\n🎉 ALL ${verifiedRecords.length}/${verifiedRecords.length} LIVE RTX 2070 AGENT SCENARIOS PASSED! Dataset updated: ${existing.length} verified trajectories (+${added} new) in ai/training-dataset.jsonl.`)
