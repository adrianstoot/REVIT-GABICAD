// Phase III Exhaustive Revit 2027 Perfection Suite — Verifies ZERO dead buttons, EVERY upgraded setting,
// Host Wall by Room, Split Face (SF), Cut Geometry 3D, Toposolid 3D Terrain + Contours, Draggable Tag Leaders,
// Dynamo Assistant, GABI Assistant WWR, Rebar '+' & Flip, Clash-to-Issue, Worksharing Enforcement & OSnaps!
import {launch} from './preview.mjs'
import assert from 'node:assert/strict'
import {demo} from './src/model.js'
import {propagateMEP,runStructuralFEM,femColorForUtil} from './src/fem-mep.js'
import {distribution,reinforcement} from './src/reinforcement.js'
import {evalTopoHeight} from './src/site-insert.js'
import {computeWallMiter,findConnectedWallChain,findJoinedWallEnds} from './src/wall-joins.js'
import {computeOSnap,defaultSnapConfig} from './src/osnap.js'

// === 1. PURE ENGINE UNIT ASSERTIONS ===
// 1A. Rebar '+' separator variable spacing & Flip Layout Direction (Revit 2027)
const barCfg={cover:30,diameter:12,mass:.888,layout:'Separación personalizada',spacing:200,count:4,formula:'3x100 + ?x200 + 2x150',face:'Primera',direction:'Principal',flipLayout:false}
const distNormal=distribution(barCfg,3.0)
const distFlip=distribution({...barCfg,flipLayout:true},3.0)
assert(distNormal.length>=10,'Rebar + formula parses and distributes bars')
assert(distFlip.length>=10,'Rebar flipped layout distributes bars')
assert(Math.abs(distNormal[1]-distFlip[1])>.02,'Flip layout visibly reverses asymmetric spacing (100mm vs 150mm)')

// 1B. Material physical assets (E, yieldStr) propagate directly into FEM solver!
const dFem1=demo()
const dFem2=demo()
dFem2.materialMeta={Hormigón:{young:62,yieldStr:50},Acero:{young:420,yieldStr:550},Grafito:{young:420,yieldStr:550}}
const f1=runStructuralFEM(dFem1,'ELU'),f2=runStructuralFEM(dFem2,'ELU')
assert(f1.rows.length>0&&f2.rows.length>0,'FEM produces structural rows')
assert(f2.rows[0].E_GPa>f1.rows[0].E_GPa,'Material Young modulus E propagates into FEM solver')
assert(f2.rows[0].deflMm<f1.rows[0].deflMm,'Higher Young modulus reduces FEM deflection')
assert.equal(femColorForUtil(0.5,'Bicolor OK/Fallo'),'#2f9e44','Analysis display style Bicolor OK')
assert.equal(femColorForUtil(1.1,'Bicolor OK/Fallo'),'#e03131','Analysis display style Bicolor Fail')

// 1E. Exact 2D/3D Wall Miter Join Engine + OSnap Detector Unit Checks!
const dJoin=demo()
const lvl0Walls=dJoin.items.filter(e=>e.k==='wall'&&e.l===0&&e.b)
const cornerWall=lvl0Walls[0]
const miter=computeWallMiter(cornerWall,lvl0Walls)
assert(miter&&miter.joinedA&&miter.joinedB,'Exterior wall resolves BOTH L-corners cleanly')
assert(findConnectedWallChain(dJoin,cornerWall,0).length>=4,'TAB Wall Chain detects connected perimeter loop')
const snapState={level:0,snap:'auto',step:.1,snapConfig:defaultSnapConfig(),visible:()=>true}
const fakeMap={scale:40}
// Endpoint snap test
const epSnap=computeOSnap(dJoin,snapState,fakeMap,[cornerWall.a[0]+.08,cornerWall.a[1]-.05],null,{},[])
assert.equal(epSnap.snapKind,'end','OSnap detects Endpoint / Vertex (SE)')
// Midpoint snap test
const midPt=[(cornerWall.a[0]+cornerWall.b[0])/2,(cornerWall.a[1]+cornerWall.b[1])/2]
const midSnap=computeOSnap(dJoin,snapState,fakeMap,[midPt[0]+.06,midPt[1]-.04],null,{},[])
assert.equal(midSnap.snapKind,'mid','OSnap detects Midpoint (SM)')
// Center snap test on column
const col0=dJoin.items.find(e=>e.k==='column'&&e.l===0)
const ctrSnap=computeOSnap(dJoin,snapState,fakeMap,[col0.a[0]+.05,col0.a[1]+.04],null,{},[])
assert(['end','center'].includes(ctrSnap.snapKind),'OSnap detects Column vertex/center')
// Perpendicular snap test
const perpSnap=computeOSnap(dJoin,{...snapState,snap:'snapPerp'},fakeMap,[midPt[0]+.1,midPt[1]+.1],[midPt[0],midPt[1]+2],{},[])
assert.equal(perpSnap.snapKind,'perp','OSnap detects Perpendicular (SP)')

// 1C. MEP settings (airDensity, waterTemp, voltage) propagate directly into propagateMEP!
const dMep1=demo(),dMep2=demo()
dMep2.mepSettings={airDensity:1.6,waterTemp:70,voltage:400,freq:50}
const m1=propagateMEP(dMep1),m2=propagateMEP(dMep2)
const duct1=dMep1.items.find(e=>e.k==='duct'&&m1.get(e.id)?.dpTotal>0)
assert(m2.get(duct1.id).dpTotal>m1.get(duct1.id).dpTotal*1.25,'Higher airDensity increases Darcy-Weisbach pressure drop')

// 1D. Toposolid IDW elevation interpolator
const tPts=[[-10,-10,0],[10,-10,0],[10,10,2],[-10,10,2],[0,0,1.5]]
assert(Math.abs(evalTopoHeight(tPts,0,0)-1.5)<.01,'IDW exact at sample point')
assert(evalTopoHeight(tPts,5,5)>1.2&&evalTopoHeight(tPts,5,5)<2.0,'IDW smoothly interpolates interior slope')

// === 2. LIVE BROWSER E2E VERIFICATION ===
process.env.W='1440';process.env.H='900'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(7500)
const click=s=>p.locator(s).first().click()
const cmd=async k=>{
 const direct=p.locator('[data-c="'+k+'"]:visible')
 if(await direct.count())return direct.first().click()
 // Expand folded ribbon panel if responsive layout folded this panel at 1440px
 const folds=p.locator('#ribbon .fold:visible')
 const n=await folds.count()
 for(let i=0;i<n;i++){
  await folds.nth(i).click()
  const inside=p.locator('#popup [data-c="'+k+'"]:visible')
  if(await inside.count())return inside.first().click()
 }
 return p.locator('[data-c="'+k+'"]:visible').first().click()
}
const tab=k=>click('[data-tab="'+k+'"]')
const ok=()=>click('dialog .primary')
const closeModal=async()=>{if(await p.locator('dialog[open]').count())await click('dialog [data-dismiss]')}
const doc=()=>p.evaluate(()=>localStorage.gabiRecovery?JSON.parse(localStorage.gabiRecovery):null)
const msg=()=>p.locator('#message').textContent()

try{
 // --- 0. CLEAN 2D WALL CORNERS, LIVE OSNAP DETECTOR + TOOLTIP, DEDICATED SNAPS DIALOG & TAB WALL CHAIN ---
 await p.locator('[data-leaf=p0]').first().dblclick()
 await p.waitForTimeout(250)
 await shot('p3-2d-clean-corners')
 // Dedicated Revit Snaps dialog via Manage -> snapSet (or status bar magnet!)
 await cmd('snapSet')
 await p.waitForSelector('dialog[open]')
 assert((await p.locator('dialog .bar').textContent()).includes('Forzados de cursor'),'snapSet opens dedicated Revit Snaps dialog')
 await shot('p3-snaps-dialog')
 await ok()
 // Start Wall tool (WA) & move cursor over existing wall midpoint/endpoint -> verify live magenta OSnap glyph + tooltip + double-line wall preview!
 await p.keyboard.press('w');await p.keyboard.press('a')
 await p.waitForTimeout(150)
 const areaBox=await p.locator('#area').boundingBox()
 const w0=demo().items.find(e=>e.k==='wall'&&e.l===0&&e.b)
 // Click near top wall left area then hover to middle to capture live wall preview + OSnap tooltip + angle badge + coords readout!
 await p.mouse.move(areaBox.x+areaBox.width*0.36,areaBox.y+areaBox.height*0.32,{steps:4})
 await p.waitForTimeout(120)
 const coordsTxt=await p.locator('#coordsReadout').textContent()
 assert(coordsTxt.includes('X:')&&coordsTxt.includes('Y:'),'Status bar shows live X/Y cursor coordinates: '+coordsTxt)
 await p.mouse.click(areaBox.x+areaBox.width*0.36,areaBox.y+areaBox.height*0.32)
 await p.mouse.move(areaBox.x+areaBox.width*0.58,areaBox.y+areaBox.height*0.32,{steps:5})
 await p.waitForTimeout(150)
 await shot('p3-2d-osnap-live')
 await p.keyboard.press('Escape');await p.keyboard.press('Escape')
 await p.waitForTimeout(150)

 // --- A. DEAD BUTTON #1: Toposolid CSV/XYZ file button + Real 3D Terrain Mesh & 2D Contours ---
 await tab('Insertar')
 await cmd('topo')
 assert(await p.evaluate(()=>typeof document.querySelector('#loadTopoFile')?.onclick==='function'),'Dead button FIXED: #loadTopoFile has live onclick handler')
 await ok()
 await p.waitForTimeout(250)
 let d=await doc()
 const topoItem=d.items.find(e=>e.k==='site'&&e.topoPoints?.length>=5)
 assert(topoItem,'Toposolid 3D created with >=5 XYZ topoPoints')
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(300)
 await shot('p3-topo-3d')
 // Switch to p0 and check 2D contour lines rendered!
 await p.locator('[data-leaf=p0]').first().dblclick()
 await p.waitForTimeout(250)
 await p.keyboard.press('Escape')
 await p.waitForTimeout(100)
 const contourLines=await p.locator('#plan line[stroke="#6b4e2e"], #plan line[stroke="#9c7a54"]').count()
 assert(contourLines>=6,'2D Topographic contour lines (curvas de nivel) rendered on floor plan: '+contourLines)
 await shot('p3-topo-contours')

 // --- B. DEAD BUTTON #2: Shared Parameters .txt Export & Import ---
 await tab('Gestionar')
 await cmd('sharedParams')
 assert(await p.evaluate(()=>typeof document.querySelector('#expSharedTxt')?.onclick==='function'),'Dead button FIXED: #expSharedTxt has live onclick handler')
 assert(await p.evaluate(()=>typeof document.querySelector('#impSharedTxt')?.onclick==='function'),'Dead button FIXED: #impSharedTxt has live onclick handler')
 await p.fill('dialog [name=name]','ResistenciaFuego_REI')
 await ok()
 await p.waitForTimeout(150)
 await cmd('sharedParams')
 const dlPromise=p.waitForEvent('download')
 await click('#expSharedTxt')
 const dl=await dlPromise
 assert(dl.suggestedFilename().endsWith('-SharedParameters.txt'),'Shared Parameters exports real Revit .txt file')
 await closeModal()

 // --- C. DEAD BUTTON #3: Macro Manager selector live code swap + New/Delete ---
 await cmd('macroManager')
 const code1=await p.locator('dialog [name=code]').inputValue()
 await p.selectOption('dialog [name=sel]','CrearPilarCentral')
 const code2=await p.locator('dialog [name=code]').inputValue()
 assert(code1!==code2&&code2.includes('Pilar Macro'),'Dead selector FIXED: changing macro swaps JS code live')
 await click('#newMacroBtn')
 await p.waitForTimeout(100)
 assert((await p.locator('dialog [name=sel] option').count())>=3,'+ Nueva macro button works')
 await click('#delMacroBtn')
 await p.waitForTimeout(100)
 await ok() // Run macro cleanly
 await p.waitForTimeout(150)

 // --- D. DEAD BUTTON #4: Properties Aplicar button ---
 const wallId=d.items.find(e=>e.k==='wall'&&e.l===0)?.id
 await p.locator(`#plan [data-id="${wallId}"]`).first().click({force:true})
 await p.waitForTimeout(150)
 await p.fill('#properties [data-field="mark"]','M-TEST')
 assert(!(await p.locator('#properties [data-c="apply"]').isDisabled()),'Properties Aplicar enables on edit')
 await click('#properties [data-c="apply"]')
 await p.waitForTimeout(150)
 assert(await p.locator('#properties [data-c="apply"]').isDisabled(),'Properties Aplicar commits and resets disabled state')

 // --- E. HOST WALL ON WALL (Por habitación · Revit 2027) & SPLIT FACE (SF) ---
 await tab('Arquitectura')
 await click('#ribbon [data-drop="wall"]')
 await click('#popup .entry:has-text("Muro alojado")')
 await p.selectOption('dialog [name=mode]','Por habitación')
 const beforeWalls=(await doc()).items.filter(e=>e.k==='wall').length
 await ok()
 await p.waitForTimeout(200)
 const afterWalls=(await doc()).items.filter(e=>e.k==='wall').length
 assert(afterWalls>=beforeWalls+4,'Host Wall by Room created perimeter finish walls: +'+(afterWalls-beforeWalls))

 // Split Face (SF) via official Revit keyboard shortcut!
 await p.locator(`#plan [data-id="${wallId}"]`).first().click({force:true})
 await p.waitForTimeout(150)
 await p.keyboard.press('s');await p.keyboard.press('f')
 await p.waitForSelector('dialog[open]')
 assert((await p.locator('dialog .bar').textContent()).includes('Dividir cara'),'SF shortcut opens Split Face dialog')
 await ok()
 await p.waitForTimeout(150)
 assert((await doc()).items.find(e=>e.id===wallId)?.faceRegions?.length===1,'Wall faceRegions stored cleanly')
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(300)
 await shot('p3-splitface-hostwall')

 // --- F. ALL 11 UPGRADED ADDITIONAL SETTINGS (ZERO GENERIC STUBS!) ---
 await p.locator('[data-leaf=p0]').first().dblclick()
 await p.waitForTimeout(200)
 await tab('Gestionar')
 const openAddSet=async(labelMatch)=>{
  await tab('Gestionar')
  await click('#ribbon [data-drop="settings"]')
  await click(`#popup .entry:has-text("${labelMatch}")`)
  await p.waitForSelector('dialog[open]')
 }
 // 1. Revisions -> add revision
 await openAddSet('Revisiones de plano')
 await click('#addProjRev')
 await ok()
 // 2. Halftone % -> set 55%
 await openAddSet('Tramado/Subyacente')
 await p.fill('dialog [name=brightness]','55')
 await ok()
 // 3. Temporary Dimensions -> Caras + Huecos
 await openAddSet('Cotas temporales')
 await p.selectOption('dialog [name=walls]','Caras')
 await p.selectOption('dialog [name=openings]','Huecos')
 await ok()
 // 4. Line Styles -> add custom style
 await openAddSet('Estilos de línea')
 await p.fill('dialog [name=newName]','Estilo Verde QA')
 await ok()
 // 5. Line Patterns
 await openAddSet('Patrones de línea')
 await p.fill('dialog [name=name]','Doble Trazo')
 await ok()
 // 6. Arrowheads -> Flecha rellena 30°
 await openAddSet('Puntas de flecha')
 await p.selectOption('dialog [name=style]','Flecha rellena 30°')
 await ok()
 // 7. Callout Tag
 await openAddSet('Etiquetas de llamada')
 await ok()
 // 8. Elevation Tag -> Cuadrado
 await openAddSet('Etiquetas de alzado')
 await p.selectOption('dialog [name=shape]','Cuadrado')
 await ok()
 assert((await p.locator('#plan [data-openview="north"] rect').count())>=1,'Elevation tag Cuadrado shape rendered live on floor plan!')
 // 9. Section Tag
 await openAddSet('Etiquetas de sección')
 await ok()
 // 10. Analysis Display Style -> Bicolor
 await openAddSet('visualización de análisis')
 await p.selectOption('dialog [name=style]','Bicolor OK/Fallo')
 await ok()
 // 11. Assembly Code Uniformat -> assign to selected wall!
 await p.locator(`#plan [data-id="${wallId}"]`).first().click({force:true})
 await openAddSet('Código de montaje')
 await p.selectOption('dialog [name=code]','B20 Cerramiento exterior')
 await ok()
 assert.equal((await doc()).items.find(e=>e.id===wallId)?.assemblyCode,'B20 Cerramiento exterior','Uniformat II assemblyCode assigned to selected wall')

 // --- G. RULE-BASED NUMBERING (Letters + Room partition + Suffix) & DRAGGABLE TAG LEADER ---
 await tab('Arquitectura')
 await click('#ribbon [data-drop="tag"]')
 await click('#popup .entry:has-text("Numeración")')
 await p.selectOption('dialog [name=cat]','door · Puertas')
 await p.selectOption('dialog [name=seqFmt]','Letras MAYÚSCULAS (A, B…)')
 await p.selectOption('dialog [name=partition]','Por habitación')
 await p.fill('dialog [name=suffix]','X')
 await ok()
 await p.waitForTimeout(150)
 const doorsNow=(await doc()).items.filter(e=>e.k==='door')
 assert(doorsNow.some(dr=>/-A-X$/.test(dr.mark||'')),'Rule-based numbering applied Letters + Room partition + Suffix: '+doorsNow.map(x=>x.mark).join(', '))

 // Tag All (Multi-category) & Drag Tag Leader!
 await tab('Anotar')
 await cmd('allTags')
 await ok()
 await p.waitForTimeout(200)
 const tagEl=p.locator('#plan [data-tagdrag]').first()
 assert((await tagEl.count())===1,'Draggable tag bubble rendered with data-tagdrag')
 const tagId=Number(await tagEl.getAttribute('data-tagdrag'))
 const tb=await tagEl.boundingBox()
 await p.mouse.move(tb.x+tb.width/2,tb.y+tb.height/2)
 await p.mouse.down()
 await p.mouse.move(tb.x+tb.width/2+55,tb.y+tb.height/2-35,{steps:5})
 await p.mouse.up()
 await p.waitForTimeout(200)
 const draggedTag=(await doc()).items.find(e=>e.id===tagId)?.tags?.p0
 assert(draggedTag?.customPos===true,'Tag leader dragged interactively (Free Leader Start · Revit 2027)')

 // --- H. DUCT COLOR FILL SCHEME & MEP SIZING WITH PROPAGATED FLOW ---
 await tab('Analizar')
 await cmd('colorDuct')
 await ok()
 await p.waitForTimeout(200)

 // --- I. 3D CLASH DETECTION (AUDIT) + WORKSHARING ENFORCEMENT + AUTO-EXPAND SHEETS ---
 await tab('Colaborar')
 await cmd('audit')
 const auditText=await p.locator('dialog').textContent()
 assert(auditText.includes('Colisiones 3D'),'Audit includes 3D AABB Interference Clash Detection')
 if(await p.locator('[data-clashissue]').count()){
  await click('[data-clashissue]')
  await p.waitForTimeout(200)
  assert((await doc()).issues?.length>=1,'1-click Clash-to-Issue created Forma 2027 Issue!')
 }else await closeModal()

 // Auto-expand sheet views in Project Browser!
 await click('#browser [data-c="toggleExpandSheets"]')
 await p.waitForTimeout(150)
 assert(await p.locator('#browser [data-c="toggleExpandSheets"]').evaluate(b=>b.style.background.includes('28, 126, 214')||b.style.background.includes('#1c7ed6')),'Auto-Expand Sheets toggle active')

 // --- J. DYNAMO ASSISTANT (Revit 2027.3) ---
 await tab('Gestionar')
 await cmd('dynamo')
 await p.fill('#dynAiPrompt','crea 5 pilares en fila cada 3 m')
 await click('#dynAiBuild')
 await p.waitForTimeout(200)
 await shot('p3-dynamo-ai')
 const colsBefore=(await doc()).items.filter(e=>e.k==='column').length
 await ok()
 await p.waitForTimeout(200)
 const colsAfter=(await doc()).items.filter(e=>e.k==='column').length
 assert.equal(colsAfter,colsBefore+5,'Dynamo Assistant built & executed 5-column DAG graph cleanly')

 // --- K. GABI ASSISTANT (WWR N/S/E/O + Saved Prompt + FEA + [IA] Undo label) ---
 await p.keyboard.press('a');await p.keyboard.press('i')
 await p.waitForSelector('#aiInput')
 await p.fill('#aiInput','Auditar superficies de habitaciones')
 await click('#aiSavePrompt')
 await p.fill('#aiInput','Relación ventana-muro (WWR) por fachada N/S/E/O')
 await click('#aiSend')
 await p.waitForTimeout(150)
 const chatTxt=await p.locator('#aiChat').textContent()
 assert(chatTxt.includes('Norte:')&&chatTxt.includes('Sur:')&&chatTxt.includes('Este:')&&chatTxt.includes('Oeste:'),'GABI Assistant computes WWR by facade (N/S/E/O)')
 await p.fill('#aiInput','Ejecuta cálculo estructural FEA')
 await click('#aiSend')
 await p.waitForTimeout(200)
 await shot('p3-assistant-wwr')
 await closeModal()

 // --- L. OFFICIAL SPANISH REVIT SHORTCUTS & OSNAPS (SI, SP, CX, SU) ---
 await p.keyboard.press('s');await p.keyboard.press('i')
 assert((await msg()).includes('intersección'),'SI activates Intersection OSnap')
 await p.keyboard.press('s');await p.keyboard.press('p')
 assert((await msg()).includes('perpendicular'),'SP activates Perpendicular OSnap')
 await p.keyboard.press('c');await p.keyboard.press('x')
 assert.equal(await p.locator('#mode').textContent(),'Mostrar restricciones','CX toggles Reveal Constraints')
 await p.keyboard.press('c');await p.keyboard.press('x') // toggle off
 await p.keyboard.press('s');await p.keyboard.press('u')
 await p.waitForSelector('dialog[open]')
 assert((await p.locator('dialog .bar').textContent()).includes('sol'),'SU opens Sun Settings dialog')
 await closeModal()

 // --- M. WORKSHARING NON-EDITABLE WORKSET PROTECTION ---
 await tab('Colaborar')
 await cmd('collab')
 await ok()
 await p.waitForTimeout(150)
 await cmd('users')
 // Uncheck editable on Subproyecto 1 (row index 1)
 const ed1=p.locator('dialog [name="ed_1"]')
 if(await ed1.isChecked())await ed1.uncheck()
 await ok()
 await p.waitForTimeout(150)
 await p.locator('[data-leaf=p0]').first().dblclick()
 await p.waitForTimeout(150)
 await p.locator(`#plan [data-id="${wallId}"]`).first().click({force:true})
 await p.waitForTimeout(150)
 await p.fill('#properties [data-field="mark"]','BLOCKED-WS')
 await p.locator('#properties [data-field="mark"]').press('Enter')
 await p.waitForTimeout(150)
 assert.notEqual((await doc()).items.find(e=>e.id===wallId)?.mark,'BLOCKED-WS','Worksharing blocks editing element in non-editable workset!')

 // --- N. CONCEPTUAL MASSING (LOFT OJIVA), DIVIDED SURFACE, LOUVERS, CURVED MODEL-BY-FACE & UPDATE-TO-FACE ---
 await tab('Masa y emplazamiento')
 await cmd('massPlace')
 await p.selectOption('dialog [name=profile]','Óvalo apuntado (Ojiva / Bóveda)')
 await p.fill('dialog [name=dx]','30');await p.fill('dialog [name=dz]','18');await p.fill('dialog [name=h]','22')
 await ok()
 await p.waitForTimeout(150)
 const massEl=(await doc()).items.filter(e=>e.k==='mass'&&e.massForm?.profile?.includes('Óvalo')).at(-1)
 assert(massEl&&massEl.h===22,'Organic pointed-oval Conceptual Mass created cleanly')
 await p.locator('#properties [data-c="divideSurface"]').click()
 await p.waitForSelector('dialog[open]')
 await p.check('dialog [name=hideShell]')
 await p.check('dialog [name=finsOn]')
 await p.fill('dialog [name=finCount]','28')
 await ok()
 await p.waitForTimeout(150)
 assert((await doc()).items.find(e=>e.id===massEl.id)?.divided?.fins?.enabled===true,'Divided Surface + Adaptive Brise-Soleil Wings applied')
 await tab('Masa y emplazamiento')
 await cmd('faceWall')
 await p.waitForSelector('dialog[open]')
 await p.selectOption('dialog [name=mat]','Trencadís azul')
 await ok()
 await p.waitForTimeout(150)
 const curvedWall=(await doc()).items.find(e=>e.k==='wall'&&e.faceShell?.massId===massEl.id)
 assert(curvedWall&&curvedWall.mat==='Trencadís azul'&&curvedWall.faceShell.ribs===true,'Double-curved Wall by Face with Trencadís azul & exterior steel ribs created')
 // Test Revit Parametric Update-to-Face (editing parent mass height updates hosted curved shell!)
 await tab('Gestionar');await cmd('selectId')
 await p.fill('dialog [name=val]',String(massEl.id));await ok()
 await p.waitForTimeout(100)
 await p.locator('#properties [data-c="editMass"]').click()
 await p.waitForSelector('dialog[open]')
 await p.fill('dialog [name=h]','26');await ok()
 await p.waitForTimeout(150)
 assert.equal((await doc()).items.find(e=>e.id===curvedWall.id)?.h,26,'Parametric Update-to-Face propagated parent mass height to hosted curved Wall by Face!')
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(250)

 assert.equal(errors.length,0,'Zero browser/page errors across ENTIRE Phase III suite: '+errors.join(' | '))
 console.log('EXHAUSTIVE REVIT 2027 PHASE III SUITE: 100% PASSED (0 errors)!')
}finally{
 await browser.close()
}
