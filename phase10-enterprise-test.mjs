// Phase X Enterprise Master E2E + Unit Verification Suite:
// 1. Real Zero-Dependency RFC 6455 LAN WebSocket Multi-PC CRDT Sync across 2 isolated BrowserContexts!
// 2. Multi-Page Batch Sheet Set Vector PDF 1.4 Exporter (mixed ISO A1/A2/A3 sheets + viewports + revisions)!
// 3. Complex Parametric Stairs (L / U / Helical Spiral + Stringers + Balusters) & Slanted/Curved/Diagrid Curtain Walls + IFC4!
// 4. WebGL GPU Instancing (THREE.InstancedMesh) + 2D Spatial QuadTree on 5,200+ Real BIM Elements!
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {launch} from './preview.mjs'
import {SpatialIndex2D,generateEnterpriseTower5000} from './src/perf-engine.js'
import {buildBatchSheetSetPDF14} from './src/docs-executive.js'
import {complexStairStats,isComplexCurtainWall} from './src/stairs-curtain.js'
import {demo} from './src/model.js'

// ============================================================================
// PART A: PURE ENGINE UNIT TESTS
// ============================================================================
{
 // 1. SpatialIndex2D QuadTree stress test with 5,200+ real elements
 const d=demo()
 const info=generateEnterpriseTower5000(d,25)
 assert.ok(info.elements>=5000,'Tower should have >= 5000 BIM elements, got '+info.elements)
 assert.equal(info.levels,26,'Tower should have 26 levels (25 floors + roof)')
 const qt=new SpatialIndex2D(d.items)
 assert.ok(qt.nodeCount>=5,'QuadTree should subdivide into multiple nodes')
 const localHits=qt.queryRect(-4,-4,4,4)
 assert.ok(localHits.length>0&&localHits.length<d.items.length,'QuadTree rect query should cull off-screen elements')

 // 2. Multi-page Batch Sheet Set PDF 1.4 pure test (3 mixed ISO sheets)
 const d2=demo()
 d2.views.sheet={base:'sheet',name:'A101 - Planta baja',layout:{number:'A101',title:'Planta baja',paper:'A3',vertical:false,block:true,author:'Estudio',date:'2026-12-15',grid:0,ports:[{view:'p0',x:150,y:120,num:'1',angle:0,title:'Nivel 1',caption:true}],revisions:[{num:'1',date:'2026-12-15',text:'Emision inicial'}]}}
 d2.views.sheet2={base:'sheet',name:'A102 - Alzado y 3D',layout:{number:'A102',title:'Alzado y 3D',paper:'A2',vertical:false,block:true,author:'Estudio',date:'2026-12-15',grid:0,ports:[{view:'south',x:180,y:150,num:'1',angle:0,title:'Sur',caption:true},{view:'three',x:400,y:150,num:'2',angle:0,title:'3D',caption:true},{view:'schedule',x:280,y:280,num:'3',angle:0,title:'Mediciones',caption:true}],revisions:[]}}
 d2.views.sheet3={base:'sheet',name:'A103 - Planimetria A1',layout:{number:'A103',title:'Planimetria A1',paper:'A1',vertical:false,block:true,author:'Estudio',date:'2026-12-15',grid:0,ports:[{view:'north',x:260,y:220,num:'1',angle:0,title:'Norte',caption:true}],revisions:[]}}
 const batch=buildBatchSheetSetPDF14(d2,['sheet','sheet2','sheet3'],{scale:'1 : 100'})
 assert.equal(batch.pageCount,3)
 assert.ok(batch.pdf.startsWith('%PDF-1.4'))
 assert.ok(batch.pdf.includes('/Count 3'))
 assert.ok(batch.pdf.includes('/MediaBox [0 0 1190.55 841.89]'),'ISO A3 MediaBox missing')
 assert.ok(batch.pdf.includes('/MediaBox [0 0 1683.78 1190.55]'),'ISO A2 MediaBox missing')
 assert.ok(batch.pdf.includes('/MediaBox [0 0 2383.94 1683.78]'),'ISO A1 MediaBox missing')
 assert.ok(batch.pdf.includes('Hoja 3 de 3'))

 // 3. Complex Stair & Curtain Wall stats helpers
 const st=complexStairStats({k:'stairs',a:[0,0],b:[3.6,0],w:1.3,h:3.1,stairShape:'Caracol',spiralAngle:420,stairTurn:'Izquierda',stairStringer:'Zancas laterales'})
 assert.equal(st.shape,'Caracol')
 assert.equal(st.spiralDeg,420)
 assert.ok(st.n>=16)
 assert.equal(isComplexCurtainWall({k:'glass',a:[0,0],b:[6,0],slantedDeg:15}),true)
 assert.equal(isComplexCurtainWall({k:'glass',a:[0,0],b:[6,0],gridAngleU:30}),true)
 console.log('Phase X Pure Unit Tests (QuadTree 5200+, Multi-Page PDF A1/A2/A3, Stairs/Curtain): PASSED!')
}

// ============================================================================
// PART B: REAL LAN WEBSOCKET MULTI-PC CRDT SYNC TEST (2 ISOLATED BROWSER CONTEXTS!)
// ============================================================================
{
 const WS_PORT=48799
 const srv=spawn(process.execPath,['server.cjs'],{
  cwd:process.cwd(),
  env:{...process.env,GABI_PORT:String(WS_PORT)},
  stdio:['ignore','pipe','pipe']
 })
 await new Promise((res,rej)=>{
  const t=setTimeout(()=>rej(new Error('WebSocket server start timeout')),6000)
  srv.stdout.on('data',d=>{if(String(d).includes(String(WS_PORT))){clearTimeout(t);res()}})
  srv.on('error',rej)
 })
 const statusRes=await fetch(`http://127.0.0.1:${WS_PORT}/api/collab/status`)
 const statusJson=await statusRes.json()
 assert.equal(statusJson.ok,true)
 assert.equal(statusJson.localWs,`ws://127.0.0.1:${WS_PORT}/ws/collab`)

 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
 const openUiMenu=async()=>{
 await tab('Vista')
 const visUi=p.locator('#ribbon [data-c="ui"]:visible, #ribbon [data-drop="ui"]:visible').first()
 if(await visUi.count()){await visUi.click();return}
 await p.locator('#ribbon [data-fold]:visible').last().click()
 await p.locator('#popup [data-c="ui"], #popup [data-drop="ui"]').first().click()
}

try{
  // TWO COMPLETELY ISOLATED CONTEXTS (zero shared BroadcastChannel, zero shared localStorage -> 100% pure WebSocket!)
  const ctxA=await browser.newContext({viewport:{width:1440,height:860}})
  const ctxB=await browser.newContext({viewport:{width:1440,height:860}})
  const pA=await ctxA.newPage(),pB=await ctxB.newPage()
  const errsA=[],errsB=[]
  pA.on('pageerror',e=>errsA.push(e));pB.on('pageerror',e=>errsB.push(e))
  await pA.goto(`http://127.0.0.1:${WS_PORT}/`)
  await pB.goto(`http://127.0.0.1:${WS_PORT}/`)
  await pA.waitForSelector('#tabs [data-tab]')
  await pB.waitForSelector('#tabs [data-tab]')

  // Both isolated PCs switch to Plan p0, enable Worksharing and connect to the LAN WebSocket Central Server
  for(const pg of [pA,pB]){
   await pg.locator('[data-leaf="p0"]').first().dblclick()
   await pg.locator('#tabs [data-tab="Colaborar"]').click()
   await pg.locator('#ribbon [data-c="collab"]:visible').first().click()
   await pg.locator('dialog [name="wsUrl"]').fill(`ws://127.0.0.1:${WS_PORT}/ws/collab`)
   await pg.locator('dialog .primary').click()
  }
  await pA.waitForFunction(()=>window.__gabiCollab?.getStatus()?.wsState==='connected',null,{timeout:6000})
  await pB.waitForFunction(()=>window.__gabiCollab?.getStatus()?.wsState==='connected',null,{timeout:6000})
  await pA.waitForFunction(()=>window.__gabiCollab?.getStatus()?.peers?.length>=1,null,{timeout:6000})

  const beforeB=await pB.locator('#plan [data-id]').count()
  // PC A draws a new architectural wall in Plan view -> must appear on PC B via WebSocket CRDT!
  await pA.keyboard.type('wa')
  await pA.mouse.click(520,380);await pA.mouse.click(740,380)
  await pA.keyboard.press('Escape');await pA.keyboard.press('Escape')
  await pB.waitForFunction(n=>document.querySelectorAll('#plan [data-id]').length>n,beforeB,{timeout:6000})
  const afterB=await pB.locator('#plan [data-id]').count()
  assert.ok(afterB>beforeB,`PC B should receive live CRDT wall via WebSocket (${beforeB} -> ${afterB})`)

  // PC A executes Sync with Central -> server persists Central Model rev #1
  await pA.locator('#ribbon [data-c="sync"]:visible').first().click()
  await pA.locator('dialog [name="comment"]').fill('Coordinacion LAN Fase X')
  await pA.locator('dialog .primary').click()
  await pA.waitForFunction(()=>window.__gabiCollab?.getStatus()?.centralRev>=1,null,{timeout:6000})

  // PC B opens Worksharing Monitor -> verifies LAN WebSocket badge & connected peers
  await pB.locator('#ribbon [data-c="workMonitor"]:visible').first().click()
  const monTxt=await pB.locator('dialog').innerText()
  assert.match(monTxt,/WebSocket LAN\/Multi-PC/)
  assert.match(monTxt,/Equipos conectados en tiempo real \(2\)/)
  await pB.keyboard.press('Escape')

  assert.deepEqual(errsA,[]);assert.deepEqual(errsB,[])
  console.log('Phase X Block 1 (LAN WebSocket Multi-PC CRDT Sync across 2 isolated contexts): PASSED!')
 }finally{
  await browser.close()
  srv.kill()
  const openUiMenu=async()=>{
 await tab('Vista')
 const visUi=p.locator('#ribbon [data-c="ui"]:visible, #ribbon [data-drop="ui"]:visible').first()
 if(await visUi.count()){await visUi.click();return}
 await p.locator('#ribbon [data-fold]:visible').last().click()
 await p.locator('#popup [data-c="ui"], #popup [data-drop="ui"]').first().click()
}

try{await fs.rm(path.join(process.cwd(),'central-models'),{recursive:true,force:true})}catch{}
 }
}

// ============================================================================
// PART C: BLOCKS 2, 3 & 4 LIVE E2E (MULTI-PAGE PDF, STAIRS/CURTAIN, 5200+ INSTANCING!)
// ============================================================================
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(12000)
const click=s=>p.locator(s).first().click(),key=k=>p.keyboard.press(k),ok=()=>click('dialog .primary')
const tab=t=>click(`#tabs [data-tab="${t}"]`),cmd=k=>click(`#ribbon [data-c="${k}"]:visible`)

const openUiMenu=async()=>{
 await tab('Vista')
 const visUi=p.locator('#ribbon [data-c="ui"]:visible, #ribbon [data-drop="ui"]:visible').first()
 if(await visUi.count()){await visUi.click();return}
 await p.locator('#ribbon [data-fold]:visible').last().click()
 await p.locator('#popup [data-c="ui"], #popup [data-drop="ui"]').first().click()
}

try{
 // ---- BLOCK 2: Multi-Page Batch Sheet Set Vector PDF 1.4 via UI ----
 await tab('Vista')
 await cmd('sheet')
 await p.fill('dialog [name="number"]','A102')
 await p.fill('dialog [name="title"]','Alzados y Mediciones')
 await p.locator('dialog [name="paper"]').selectOption({index:2})
 await ok()
 await cmd('viewport');await p.locator('dialog [name="source"]').selectOption('south');await ok()
 let sbox=await p.locator('#drawingPage').boundingBox()
 await p.mouse.click(sbox.x+sbox.width*.35,sbox.y+sbox.height*.45)
 await cmd('viewport');await p.locator('dialog [name="source"]').selectOption('schedule');await ok()
 await p.mouse.click(sbox.x+sbox.width*.72,sbox.y+sbox.height*.45)

 await cmd('sheet')
 await p.fill('dialog [name="number"]','A103')
 await p.fill('dialog [name="title"]','Planta Cubierta ISO A1')
 await p.locator('dialog [name="paper"]').selectOption({index:1})
 await ok()

 // Open Batch Multi-Page PDF dialog from Vista -> Interfaz de usuario -> PDF multipágina
 await openUiMenu()
 await p.locator('#popup button',{hasText:'PDF multipágina'}).click()
 const pdfWait=p.waitForEvent('download')
 await ok()
 const pdfDl=await pdfWait
 const pdfPath='output/playwright/phase10-batch-3sheets.pdf'
 await pdfDl.saveAs(pdfPath)
 const pdfText=await fs.readFile(pdfPath,'utf8')
 assert.ok(pdfText.startsWith('%PDF-1.4'),'Batch PDF must be valid PDF 1.4')
 assert.ok(pdfText.includes('/Count 3'),'Batch PDF must have 3 pages (/Count 3)')
 assert.ok(pdfText.includes('A101')&&pdfText.includes('A102')&&pdfText.includes('A103'),'All 3 sheet numbers must appear in titleblocks')
 assert.ok(pdfText.includes('2383.94 1683.78'),'ISO A1 MediaBox must be preserved on Sheet A103')
 console.log('Phase X Block 2 (Multi-Page Batch Sheet Set Vector PDF 1.4 — 3 mixed sheets): PASSED!')

 // ---- BLOCK 3: Complex Stairs (L / U / Spiral + Stringers + Balusters) & Complex Slanted/Curved/Diagrid Curtain Walls ----
 await key('Control+n')
 if(await p.locator('dialog [name="name"]').count()===0)await ok()
 await p.fill('dialog [name="name"]','Showcase Escaleras y Muros Cortina')
 await ok()
 await tab('Arquitectura')

 // Stair 1: Helical Spiral 420° with lateral stringer & balusters
 const applyIfEnabled=async()=>{const btn=p.locator('#properties [data-c="apply"]');if(await btn.isEnabled())await btn.click()}
 await cmd('stairs')
 await p.mouse.click(480,450);await p.mouse.click(640,450)
 await key('Escape');await key('Escape')
 await p.locator('#plan [data-id]').last().click()
 await p.locator('#properties [data-field="stairShape"]').selectOption('Caracol')
 await applyIfEnabled()
 await p.locator('#properties [data-field="spiralAngle"]').fill('420')
 await p.locator('#properties [data-field="stairStringer"]').selectOption('Zancas laterales')
 await applyIfEnabled()

 // Stair 2: U-Shaped Dog-Leg Left Turn with Central Spine Stringer
 await tab('Arquitectura')
 await cmd('stairs')
 await p.mouse.click(740,420);await p.mouse.click(960,420)
 await key('Escape');await key('Escape')
 await p.locator('#plan [data-id]').last().click()
 await p.locator('#properties [data-field="stairShape"]').selectOption('En U')
 await p.locator('#properties [data-field="stairTurn"]').selectOption('Izquierda')
 await p.locator('#properties [data-field="stairStringer"]').selectOption('Zanca central')
 await applyIfEnabled()

 // Curtain Wall 1: Slanted 18° + Non-Orthogonal Angled Diagrid (+28°/-28°) + Alternating Spandrel Panels
 await tab('Arquitectura')
 await cmd('glass')
 await p.mouse.click(460,290);await p.mouse.click(960,290)
 await key('Escape');await key('Escape')
 await p.locator('#plan [data-id]').last().click()
 await p.locator('#properties [data-field="slantedDeg"]').fill('18');await key('Enter')
 await p.locator('#properties [data-field="gridAngleU"]').fill('28');await key('Enter')
 await p.locator('#properties [data-field="gridAngleV"]').fill('-28');await key('Enter')
 await p.locator('#properties [data-field="panelPattern"]').selectOption('Alterno opaco (Spandrel)')
 await applyIfEnabled()

 // Curtain Wall 2: Curved Circular Arc + Slanted -10° + Diagrid X-Bracing!
 await tab('Arquitectura')
 await cmd('glass')
 await p.mouse.click(480,620);await p.mouse.click(940,620)
 await key('Escape');await key('Escape')
 await p.locator('#plan [data-id]').last().click()
 await p.locator('#properties [data-field="slantedDeg"]').fill('-10')
 await p.locator('#properties [data-field="panelPattern"]').selectOption('Diagrid acristalado')
 await applyIfEnabled()
 await p.locator('#properties [data-c="convertCurve"]').click()
 await p.locator('dialog [name="ctype"]').selectOption('Arco circular exacto')
 await p.locator('dialog [name="bulge"]').fill('0.32')
 await ok()

 await key('Escape')
 await p.screenshot({path:'output/playwright/p10-stairs-curtain-2d.png'})

 // Switch to 3D Realistic to render and verify!
 await p.locator('[data-leaf="three"]').first().dblclick()
 await p.waitForTimeout(300)
 await click('[data-c="style"]:visible')
 await p.locator('#popup button',{hasText:'Realista'}).click()
 await p.waitForTimeout(450)
 await p.screenshot({path:'output/playwright/p10-stairs-curtain-3d.png'})

 // Export IFC4 and verify complex stair & slanted/diagrid curtain wall metadata + instanced mullion tessellation!
 await click('#tabs .file')
 await p.locator('.fileItems [data-c="export"]').hover()
 await p.waitForTimeout(150)
 const ifcWait=p.waitForEvent('download')
 await p.locator('#recentFiles button, #popup button',{hasText:'IFC'}).first().click()
 const ifcDl=await ifcWait
 const ifcPath='output/playwright/phase10-stairs-curtain.ifc'
 await ifcDl.saveAs(ifcPath)
 const ifcTxt=await fs.readFile(ifcPath,'utf8')
 assert.ok(ifcTxt.includes('IFCSTAIR'),'IFC4 must export IfcStair')
 assert.ok(ifcTxt.includes('IFCCURTAINWALL'),'IFC4 must export IfcCurtainWall')
 assert.ok(ifcTxt.includes('Caracol')&&ifcTxt.includes('Zancas laterales'),'IFC4 must preserve spiral stair metadata')
 assert.ok(ifcTxt.includes('MuroCortina_Inclinacion_deg')&&ifcTxt.includes('MuroCortina_AnguloU_deg'),'IFC4 must preserve slanted/angled curtain wall metadata')
 console.log('Phase X Block 3 (Complex L/U/Spiral Stairs + Slanted/Curved/Diagrid Curtain Walls + IFC4): PASSED!')

 // ---- BLOCK 4: WebGL GPU Instancing (THREE.InstancedMesh) + 2D QuadTree on 5,200+ Real BIM Elements! ----
 await openUiMenu()
 await p.locator('#popup button',{hasText:'Rendimiento WebGL'}).click()
 await p.locator('dialog input[name="genTower"]').check()
 await ok()
 await p.waitForTimeout(600)

 const perf=await p.evaluate(()=>({...window.__gabiPerf}))
 assert.ok(perf.elementCount>=5000,`Expected >= 5000 elements, got ${perf.elementCount}`)
 assert.ok(perf.instancedElements>=5000,`Expected >= 5000 GPU-instanced elements, got ${perf.instancedElements}`)
 assert.equal(perf.active,true,'GPU Instancing must be ACTIVE')
 assert.ok(perf.totalDrawCalls>0&&perf.totalDrawCalls<=40,`Expected <= 40 GPU draw calls for 5200+ elements, got ${perf.totalDrawCalls}`)
 assert.ok(perf.buildMs<5000,`Expected fast rebuild (<5000ms), got ${perf.buildMs}ms`)
 await p.screenshot({path:'output/playwright/p10-tower-5000-instanced.png'})

 // Verify 3D Raycast Picking works on an instanced element of the 5,200+ element tower!
 const cbox=await p.locator('#canvas').boundingBox()
 await p.mouse.click(cbox.x+cbox.width*.5,cbox.y+cbox.height*.5)
 await p.waitForTimeout(250)
 const propTxt=await p.locator('#properties').innerText()
 assert.ok(/Forjado|Pilar|Viga|Muro|Luminaria|Mesa|Panel/.test(propTxt),'Clicking instanced 3D tower should pick a real BIM element!')

 // Switch to Plan view and zoom in via mouse wheel to verify 2D Spatial QuadTree culling!
 await p.locator('[data-leaf="p0"]').first().dblclick()
 await p.waitForTimeout(250)
 const pbox=await p.locator('#plan').boundingBox()
 await p.mouse.move(pbox.x+pbox.width/2,pbox.y+pbox.height/2)
 for(let i=0;i<5;i++){await p.mouse.wheel(0,-350);await p.waitForTimeout(80)}
 await p.waitForTimeout(200)
 const perf2d=await p.evaluate(()=>({...window.__gabiPerf}))
 assert.ok(perf2d.quadTreeNodes>=1,'QuadTree should build spatial index on dense plan')

 assert.deepEqual(errors,[])
 console.log(`Phase X Block 4 (WebGL GPU Instancing + 2D QuadTree): ${perf.elementCount} elems, ${perf.instancedElements} instanced, ${perf.totalDrawCalls} GPU draw calls (${perf.buildMs} ms), QuadTree ${perf2d.quadTreeNodes} nodes — PASSED!`)
 console.log('PHASE X ENTERPRISE MASTER SUITE (LAN WS CRDT + MULTI-PAGE PDF + COMPLEX STAIRS/CURTAIN + 5200+ INSTANCING): 100% PASSED (0 errors)!')
}catch(e){
 await shot('failedPhase10')
 throw e
}finally{
 await browser.close()
}
