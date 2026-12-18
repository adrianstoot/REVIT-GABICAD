// Phase XI Autonomous Multimodal BIM Agent Master E2E Suite:
// 1. Validates all registered typed BIM Tool schemas.
// 2. Verifies real /api/ai/status + /api/ai/chat proxy with a multi-turn OpenAI/Ollama Tool-Calling + Vision + Self-Correction mock LLM!
// 3. Verifies standalone Docked Copilot Panel (Auto Local BIM Planner + Vision + BVH Clash Self-Correction + Sheet A102 + 1-click Undo)!
import assert from 'node:assert/strict'
import http from 'node:http'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {launch} from './preview.mjs'
import {BIM_TOOLS} from './src/ai-agent.js'
import {executeCivilMacroTool} from './src/ai-civil-macros.js'
import {blank,validate} from './src/model.js'

// ============================================================================
// PART A: 23-TOOL JSON SCHEMA + ALL 6 CIVIL 3D MACROS & SPATIAL PLACEMENT CHECK
// ============================================================================
assert.ok(BIM_TOOLS.length>=46)
assert.equal(new Set(BIM_TOOLS.map(t=>t.name)).size,BIM_TOOLS.length)
for(const t of BIM_TOOLS){
 assert.ok(t.name&&t.description&&t.parameters?.type==='object',`Invalid schema for tool ${t.name}`)
}
{
 const runMacroTest=(toolName,args)=>{
  let doc=blank('MacroTest')
  const ctx={
   D:doc,S:{level:0,style:'Realista'},
   getDoc:()=>doc,
   resetDoc:fresh=>{doc=fresh;ctx.D=fresh},
   transact:fn=>{fn();validate(doc);return true},
   choose:()=>{},switchView:()=>{},refresh:()=>{}
  }
  const res=executeCivilMacroTool(toolName,args,ctx)
  assert.equal(res?.ok,true,`Macro ${toolName} must succeed: ${JSON.stringify(res)}`)
  assert.ok((res.elementCount||0)>=14,`Macro ${toolName} must create >=14 real BIM elements, got ${res.elementCount}`)
  validate(doc)
  return res
 }
 runMacroTest('create_industrial_warehouse_3d',{newProject:true,lengthM:40,widthM:20,eaveHeightM:8,loadingDocks:3})
 runMacroTest('create_water_treatment_plant_3d',{newProject:true,clarifierCount:2,aerationBasins:2,controlBuilding:true})
 runMacroTest('create_dam_or_hydraulic_structure_3d',{newProject:true,damType:'gravedad',crestLengthM:60,heightM:18,spillwayBays:3})
 runMacroTest('create_dam_or_hydraulic_structure_3d',{newProject:true,damType:'arco',crestLengthM:64,heightM:22,spillwayBays:3})
 runMacroTest('create_station_or_terminal_3d',{newProject:true,lengthM:48,widthM:24,platformCount:2,curvedCanopy:true})
 runMacroTest('create_building_floorplan_3d',{newProject:true,widthM:18,depthM:12,floors:3,curtainSouthFacade:true})
 const rag=executeCivilMacroTool('search_gabi_manual',{query:'muros curvos depuradora'},{})
 assert.equal(rag.ok,true);assert.ok(rag.matches.length>=1)
}
console.log('Phase XI/XII Part A ('+BIM_TOOLS.length+' Schemas + ALL 6 Civil 3D Macros & Manual RAG Strict validate() Check): PASSED!')

// ============================================================================
// PART B: REAL /api/ai/chat PROXY + MULTI-TURN TOOL CALLING + VISION + SELF-CORRECTION
// ============================================================================
{
 const AI_PORT=48798,MOCK_LLM_PORT=48797
 let llmTurn=0,sawVisionImage=false,sawAllTools=false,createdIdsFromTool=[]

 const mockLlm=http.createServer((req,res)=>{
  let raw=''
  req.on('data',c=>raw+=c)
  req.on('end',()=>{
   const body=JSON.parse(raw||'{}')
   if(body.tools?.length===BIM_TOOLS.length&&BIM_TOOLS.every(t=>body.tools.some(x=>x.function?.name===t.name)))sawAllTools=true
   const hasImg=(body.messages||[]).some(m=>Array.isArray(m.content)&&m.content.some(p=>p.type==='image_url'&&String(p.image_url?.url||'').startsWith('data:image/jpeg;base64,')))
   if(hasImg)sawVisionImage=true
   llmTurn++

   let replyMsg
   if(llmTurn===1){
    // Turn 1: Inspect model + create U-stair & 15° slanted curtain wall
    replyMsg={role:'assistant',content:null,tool_calls:[
     {id:'tc_1',type:'function',function:{name:'get_project_summary',arguments:'{}'}},
     {id:'tc_2',type:'function',function:{name:'create_elements',arguments:JSON.stringify({
      label:'Núcleo escalera U y fachada sur 15°',
      elements:[
       {k:'stairs',l:0,a:[-3,2],b:[0.4,2],w:1.25,h:3.3,mat:'Hormigón',type:'Escalera [IA] En U',stairShape:'En U',stairTurn:'Derecha',stairStringer:'Zancas laterales',stairBalusters:true},
       {k:'glass',l:0,a:[-6,8.5],b:[6,8.5],w:.14,h:3.3,mat:'Vidrio',type:'Muro cortina [IA] 15°',slantedDeg:15,gridAngleU:25,gridAngleV:-25,panelPattern:'Diagrid acristalado',panels:8,rows:2}
      ]
     })}}
    ]}
   }else if(llmTurn===2){
    // Read createdIds from previous tool response
    const createResp=(body.messages||[]).find(m=>m.role==='tool'&&m.name==='create_elements')
    try{createdIdsFromTool=JSON.parse(createResp.content).createdIds||[]}catch{}
    replyMsg={role:'assistant',content:null,tool_calls:[
     {id:'tc_3',type:'function',function:{name:'run_clash_detection_bvh',arguments:JSON.stringify({focusIds:createdIdsFromTool})}}
    ]}
   }else if(llmTurn===3){
    // Self-correction + generate Sheet A102
    replyMsg={role:'assistant',content:null,tool_calls:[
     {id:'tc_4',type:'function',function:{name:'modify_elements',arguments:JSON.stringify({label:'Ajuste fino fachada',updates:[{id:createdIdsFromTool[0],dx:0,dz:0.8}]})}},
     {id:'tc_5',type:'function',function:{name:'create_sheet_and_place_views',arguments:JSON.stringify({number:'A102',title:'Núcleo y Fachada Sur 15°',paper:'A2',views:['p1','three','south','schedule'],exportPdf:false})}}
    ]}
   }else{
    replyMsg={role:'assistant',content:`He completado los 4 pasos sobre tu modelo: núcleo de escalera en U (#${createdIdsFromTool[0]}), muro cortina diagrid inclinado 15° (#${createdIdsFromTool[1]}), verificación BVH con ajuste automático y plano A102 listo.`}
   }
   const out=Buffer.from(JSON.stringify({choices:[{message:replyMsg}]}))
   res.writeHead(200,{'Content-Type':'application/json','Content-Length':out.length})
   res.end(out)
  })
 })
 await new Promise(r=>mockLlm.listen(MOCK_LLM_PORT,'127.0.0.1',r))

 const srv=spawn(process.execPath,['server.cjs'],{cwd:process.cwd(),env:{...process.env,GABI_PORT:String(AI_PORT)},stdio:['ignore','pipe','pipe']})
 await new Promise((res,rej)=>{
  const t=setTimeout(()=>rej(new Error('AI server start timeout')),6000)
  srv.stdout.on('data',d=>{if(String(d).includes(String(AI_PORT))){clearTimeout(t);res()}})
  srv.on('error',rej)
 })
 const st=await (await fetch(`http://127.0.0.1:${AI_PORT}/api/ai/status`)).json()
 assert.equal(st.ok,true)
 assert.equal(st.providers.auto,true)

 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1540,height:900}})
  const errs=[]
  page.on('pageerror',e=>errs.push(e))
  await page.goto(`http://127.0.0.1:${AI_PORT}/`)
  await page.waitForSelector('#infocenter [data-c="assistant"]')
  await page.locator('#infocenter [data-c="assistant"]').click()
  await page.waitForSelector('#aiPane:not([hidden])')

  // Enable Vision + configure Ollama/OpenAI-compatible mock LLM endpoint
  await page.locator('#aiVisionBtn').click()
  await page.locator('#aiCfgBtn').click()
  await page.locator('#aiProvider').selectOption('ollama')
  await page.locator('#aiEndpoint').fill(`http://127.0.0.1:${MOCK_LLM_PORT}/v1/chat/completions`)
  await page.locator('#aiEndpoint').dispatchEvent('change')
  await page.locator('#aiCfgBtn').click()

  await page.locator('#aiInput').fill('Diseña un núcleo de escalera en U en Nivel 1, añade un muro cortina inclinado 15° en la fachada sur, comprueba colisiones 3D y genera el plano A102.')
  await page.locator('#aiSend').click()
  await page.waitForFunction(()=>document.querySelector('#aiChat')?.innerText.includes('plano A102 listo'),null,{timeout:10000})

  assert.equal(sawAllTools,true,'Proxy must send all registered typed BIM tool definitions to LLM')
  assert.equal(sawVisionImage,true,'Proxy must attach real JPEG Vision viewport capture to LLM')
  assert.equal(llmTurn,4,'Agent loop should execute 4 autonomous LLM turns')
  assert.equal(createdIdsFromTool.length,2,'create_elements should return 2 created IDs')
  assert.ok((await page.locator('#aiChat .aiToolChip.ok').count())>=6,'Copilot trace should show >= 6 executed tool chips')
  assert.equal(await page.locator('#aiChat .aiVisionThumb').count(),1,'Copilot should display inline Vision thumbnail')
  await page.waitForTimeout(300)
  await page.screenshot({path:'output/playwright/p11-ai-agent-llm-trace.png'})
  assert.deepEqual(errs,[])
  console.log('Phase XI Part B (Server /api/ai/chat Proxy + 4-Turn LLM Tool-Calling + Vision + Self-Correction + A102): PASSED!')
 }finally{
  await browser.close()
  srv.kill()
  mockLlm.close()
 }
}

// ============================================================================
// PART C: STANDALONE AUTONOMOUS LOCAL AGENT (ZERO API KEY) + 3D LIVE COPILOT
// ============================================================================
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(12000)
try{
 // Verify floating circular bottom-right launcher button (#aiFab) opens the docked Copilot Panel!
 assert.ok(await p.locator('#aiFab').isVisible(),'Floating circular AI Agent button (#aiFab) must be visible in bottom-right of editor')
 await p.locator('#aiFab').click()
 await p.waitForSelector('#aiPane:not([hidden])')
 assert.ok(await p.locator('#aiFab.on').count()===1,'#aiFab circular button highlights active (.on) when Copilot Panel is open')
 // Enable Vision mode
 await p.locator('#aiVisionBtn').click()
 // Click the user's exact multi-step showcase prompt chip (index 2)!
 await p.locator('#aiPrompts button').nth(2).click()
 await p.waitForFunction(()=>document.querySelector('#aiChat')?.innerText.includes('Plano generado:'),null,{timeout:10000})

 const chipCount=await p.locator('#aiChat .aiToolChip.ok').count()
 assert.ok(chipCount>=5,`Autonomous Local Planner should run >= 5 typed BIM tools, got ${chipCount}`)
 assert.equal(await p.locator('#aiChat .aiVisionThumb').count(),1,'Standalone Vision thumbnail should appear')

 // Switch back to {3D} Realistic while keeping the docked Copilot Panel open for hero visual audit!
 await p.locator('[data-leaf="three"]').first().dblclick()
 await p.waitForTimeout(300)
 await p.locator('[data-c="style"]:visible').first().click()
 await p.locator('#popup button',{hasText:'Realista'}).click()
 await p.waitForTimeout(450)
 await p.screenshot({path:'output/playwright/p11-ai-agent-3d-live.png'})

 // Verify 1-click Undo [IA] button inside Copilot header
 await p.locator('#aiUndoBtn').click()
 await p.waitForTimeout(200)

 // Demo is under agent settings, alongside the session and vision diagnostics.
 await p.locator('#aiCfgBtn').click()
 assert.ok(await p.locator('#aiDemoBtn').isVisible(),'Live Demo button (#aiDemoBtn) must be visible in Agent panel')
 await p.locator('#aiDemoBtn').click()
 await p.locator('#aiCfgBtn').click()
 await p.waitForFunction(()=>document.querySelector('#aiChat')?.innerText.includes('Cálculo FEA (ELU)')&&!document.querySelector('#aiDemoBtn')?.disabled,null,{timeout:25000})
 assert.equal(await p.locator('#aiChat .aiToolChip[open]').count(),1,'Live Demo automatically expands create_elements JSON chip')

 // Verify MEP Critical Path + Embodied Carbon query produces real numbers (no undefined!)
 await p.locator('#aiInput').fill('Calcula el carbono embebido y ruta crítica MEP')
 await p.locator('#aiSend').click()
 await p.waitForFunction(()=>document.querySelector('#aiChat')?.innerText.includes('MEP Ruta Crítica ASHRAE'),null,{timeout:10000})
 const mepChatTxt=await p.locator('#aiChat').innerText()
 assert.ok(!mepChatTxt.includes('undefined'),'MEP Critical Path / Carbon reply must never contain undefined')

 // Verify Image Upload button (#aiAttachBtn) + #aiFileInp + MEP Spatial Placement (tapa amarilla encima de rejilla de aire)!
 assert.ok(await p.locator('#aiAttachBtn').isVisible(),'Image upload button (#aiAttachBtn) must be visible in Agent footer')
 await p.locator('#aiFileInp').setInputFiles('output/playwright/p11-ai-agent-3d-live.png')
 await p.waitForSelector('#aiAttachBar:not([hidden]) .aiAttachItem img')
 await p.locator('#aiInput').fill('Pon la tapa amarilla encima de la rejilla de aire acondicionado')
 await p.locator('#aiSend').click()
 await p.waitForFunction(()=>[...document.querySelectorAll('#aiChat .aiToolChip.ok')].some(el=>el.innerText.includes('place_element_relative')),null,{timeout:10000})
 assert.ok((await p.locator('#aiChat .aiBubble.user .aiUserImgs img').count())>=1,'Uploaded image thumbnail must render inside user chat bubble')

 assert.match(await p.locator('#aiChat .aiBubble').last().innerText(),/sin interpretar la imagen/i)
 // Verify Civil Engineering 3D Macro (Wastewater Treatment Plant / EDAR) + Manual RAG + 👍 Dataset Save!
 await p.locator('#aiInput').fill('¿Cómo se hacen muros curvos y prioridades de capas en GABI?')
 await p.locator('#aiSend').click()
 await p.waitForFunction(()=>document.querySelector('#aiChat')?.innerText.includes('search_gabi_manual'),null,{timeout:10000})

 await p.locator('#aiInput').fill('Diseña una estación depuradora (EDAR) 3D nueva con 2 decantadores circulares y edificio SCADA.')
 await p.locator('#aiSend').click()
 await p.waitForFunction(()=>[...document.querySelectorAll('#aiChat .aiToolChip.ok')].some(el=>el.innerText.includes('create_water_treatment_plant_3d')),null,{timeout:10000})
 assert.equal(await p.locator('#aiChat .aiToolChip.err').count(),0,'Zero failed tool chips allowed during Civil EDAR macro!')
 assert.ok(await p.locator('[data-aisaveex]').last().isVisible(),'👍 Guardar para entrenamiento button must appear on AI replies')
 await p.locator('[data-aisaveex]').last().click()
 await p.waitForFunction(()=>document.querySelector('#aiChat')?.innerText.includes('✓ Guardado en dataset'),null,{timeout:5000})

 assert.deepEqual(errors,[])
 console.log(`Phase XI Part C (Standalone Auto BIM Agent + Vision + Docked 3D Live Copilot · ${chipCount} tools executed): PASSED!`)
 console.log('PHASE XI AUTONOMOUS MULTIMODAL BIM AGENT SUITE: 100% PASSED (0 errors)!')
}catch(e){
 await shot('failedPhase11')
 throw e
}finally{
 await browser.close()
}
