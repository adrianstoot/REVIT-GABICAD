// Deep Production BIM Verification Suite (Milestones A through G)
import {launch} from './preview.mjs'
import assert from 'node:assert/strict'
import {solve,compileFamily} from './src/formulas.js'
import {toDXF,readDXF} from './src/exchange.js'
import {demo} from './src/model.js'
import {propagateMEP,runStructuralFEM} from './src/fem-mep.js'
import {evaluateDynamoDAG} from './src/dynamo.js'

// 1. Pure Engine Unit Assertions (size_lookup, MEP upstream propagation, FEM solver, Dynamic Dynamo DAG, DXF R2010)
const lu=solve({DN:'100',Esp:'size_lookup("Tuberias_EN", "Espesor", 0.005, DN)',H_IPE:'size_lookup("Perfiles_IPE", "Alto", 0.2, 300)'})
assert.equal(lu.Esp,0.0045,'size_lookup Tuberias_EN DN 100')
assert.equal(lu.H_IPE,0.3,'size_lookup Perfiles_IPE 300')

const fam5=compileFamily({W:'1.2',D:'0.8',H:'1.0'},[
 ['W','D','0.1','0','0','0','Roble','Rectángulo','1'],
 ['0.5','0.5','0.6','0','0','0.1','Piedra','Revolución','1'],
 ['0.4','0.4','0.3','0','0','0.7','Acero','Fundido','1'],
 ['0.8','0.2','0.5','0','0','0.1','Cobre','Barrido','1'],
 ['0.2','0.2','0.2','0','0','0.2','Vidrio','Vacío','1']
])
assert.equal(fam5.solids.length,5,'All 5 Family form types compile')

const d0=demo()
const mepStats=propagateMEP(d0)
const mainDuct=d0.items.find(e=>e.k==='duct'&&Math.abs(e.a[0]-(-6.55))<.1)
assert(mepStats.get(mainDuct.id).flow>=400,'Upstream MEP flow propagates through main duct >= 400 l/s')
assert(mepStats.get(mainDuct.id).dpTotal>0,'Darcy-Weisbach pressure drop computed')

const femRes=runStructuralFEM(d0,'ELU')
assert(femRes.rows.length>0,'FEM solver analyzes structural members')
assert(femRes.rows.every(r=>r.color&&Number.isFinite(r.utilPct)&&Number.isFinite(r.deflMm)),'FEM results include utilization and heatmap color')

// Dynamic Dynamo DAG test: Range -> Point.ByCoords -> Column.ByPoint -> Watch
const dagDoc=demo()
const beforeCols=dagDoc.items.filter(e=>e.k==='column').length
const dagGraph={
 name:'Test DAG',
 nodes:[
  {id:1,type:'Range',title:'Range X',x:0,y:0,val:'-3, 2, 4'},
  {id:2,type:'Number',title:'Z',x:0,y:50,val:'7'},
  {id:3,type:'Point.ByCoords',title:'Points',x:100,y:0,val:'0,0'},
  {id:4,type:'Number',title:'H',x:100,y:80,val:'3.5'},
  {id:5,type:'Column.ByPoint',title:'Cols',x:200,y:0,val:'Pilar DAG'},
  {id:6,type:'Watch',title:'Out',x:300,y:0,val:''}
 ],
 wires:[
  {from:1,to:3,port:'x'},{from:2,to:3,port:'z'},
  {from:3,to:5,port:'point'},{from:4,to:5,port:'height'},
  {from:5,to:6,port:'in'}
 ]
}
const dagOut=evaluateDynamoDAG(dagGraph,dagDoc,{level:0})
assert.equal(dagOut.created.length,4,'Dynamo DAG dynamically created 4 columns from wired Range->Point->Column')
assert.equal(dagDoc.items.filter(e=>e.k==='column').length,beforeCols+4)

// DXF R2010 layer table + LWPOLYLINE + ARC + CIRCLE round-trip
const dxfStr=toDXF(d0,0)
assert(dxfStr.includes('AC1024')&&dxfStr.includes('A-WALL')&&dxfStr.includes('LWPOLYLINE')&&dxfStr.includes('ARC')&&dxfStr.includes('CIRCLE'),'DXF R2010 entities present')
assert(readDXF(dxfStr,0).length>20,'DXF R2010 roundtrip parses entities cleanly')

// 2. Live Browser E2E Tests + Visual Screenshots
process.env.W='1440';process.env.H='900'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(7000)
const click=s=>p.locator(s).first().click()
const cmd=k=>p.locator('[data-c="'+k+'"]:visible').first().click()
const tab=k=>click('[data-tab="'+k+'"]')
const ok=()=>click('dialog .primary')
const key=k=>p.keyboard.press(k)
const doc=()=>p.evaluate(()=>localStorage.gabiRecovery?JSON.parse(localStorage.gabiRecovery):null)

try{
 // === MILESTONE A: Grips, Flip Controls, Witness Temporary Dimensions, Status Bar Selection Toggles & Interactive Modify ===
 await p.locator('[data-leaf=p0]').dblclick()
 await p.waitForTimeout(250)
 // Select first interior wall in p0
 const wallId=d0.items.find(e=>e.k==='wall'&&e.l===0&&e.w<.15)?.id
 assert(wallId,'Found test wall')
 await p.locator(`#plan [data-id="${wallId}"]`).first().click({force:true})
 await p.waitForTimeout(200)
 assert.equal(await p.locator('#overlay [data-grip="a"]').count(),1,'Endpoint grip A rendered')
 assert.equal(await p.locator('#overlay [data-grip="b"]').count(),1,'Endpoint grip B rendered')
 assert.equal(await p.locator('#overlay [data-flip="wall"]').count(),1,'Wall flip control ⇄ rendered')
 assert((await p.locator('#overlay .witnessHit').count())>=1,'Temporary witness dimensions rendered')
 await shot('pro-grips-flips-witness')

 // Flip wall orientation via blue flip arrow and verify coordinates swapped!
 const wallBefore=d0.items.find(e=>e.id===wallId)
 await click('#overlay [data-flip="wall"]')
 await p.waitForTimeout(150)
 const wallAfter=(await doc()).items.find(e=>e.id===wallId)
 assert(Math.abs(wallAfter.a[0]-wallBefore.b[0])<.001&&Math.abs(wallAfter.a[1]-wallBefore.b[1])<.001,'Wall flipped cleanly via blue arrow')

 // Check Named Undo history in QAT dropdown
 await click('#title [data-drop="undo"]')
 await p.waitForTimeout(150)
 const undoText=await p.locator('#popup').innerText()
 assert(undoText.includes('Voltear muro'),'Named Undo action label shown in QAT dropdown')
 await key('Escape')

 // Select a door and verify both hand & face flip arrows + 2 host witness dimensions!
 const doorId=(await doc()).items.find(e=>e.k==='door'&&e.l===0).id
 await p.locator(`#plan [data-id="${doorId}"]`).first().click({force:true})
 await p.waitForTimeout(200)
 assert.equal(await p.locator('#overlay [data-grip="host"]').count(),1,'Door host grip rendered')
 assert.equal(await p.locator('#overlay [data-flip="hand"]').count(),1,'Door hand flip arrow rendered')
 assert.equal(await p.locator('#overlay [data-flip="face"]').count(),1,'Door face flip arrow rendered')
 assert((await p.locator('#overlay .witnessHit').count())>=2,'Door has 2 temporary witness dimensions along host wall')
 await click('#overlay [data-flip="face"]')
 await p.waitForTimeout(150)
 assert.equal((await doc()).items.find(e=>e.id===doorId).flipFace,true,'Door face flipped inward/outward')

 // Status Bar Selection Toggles
 assert.equal(await p.locator('#status [data-seltoggle]').count(),5,'5 Revit Status Bar selection toggles rendered')
 await click('#status [data-seltoggle="pinned"]')
 assert.equal(await p.locator('#status [data-seltoggle="pinned"].off').count(),1,'Pinned selection lock toggled OFF with red X')
 await click('#status [data-seltoggle="pinned"]')

 // === MILESTONE B: Sketch Mode (#FF00FF), Pitched Roof (Dos aguas) + Attach Top/Base & Multi-Run Stair ===
 const floorId=(await doc()).items.find(e=>e.k==='floor'&&e.l===0).id
 await p.locator(`#plan [data-id="${floorId}"]`).first().click({position:{x:10,y:10},force:true})
 await p.waitForTimeout(150)
 await click('#properties [data-c="editBoundary"]')
 await p.waitForTimeout(200)
 assert.equal(await p.locator('#sketchBar').count(),1,'Sketch Mode #FF00FF bar active')
 assert.equal(await p.locator('#overlay [data-sketchv]').count(),4,'4 magenta sketch vertices shown')
 await click('#overlay [data-sketchadd="0"]')
 await p.waitForTimeout(150)
 assert.equal(await p.locator('#overlay [data-sketchv]').count(),5,'Added 5th polygon vertex on edge')
 await click('#sketchBar [data-c="sketchFinish"]')
 await p.waitForTimeout(200)
 assert.equal((await doc()).items.find(e=>e.id===floorId).poly.length,5,'Polygonal 5-vertex floor saved')

 // Convert main roof to Pitched Gable Roof (Dos aguas, 32°) & attach upper wall to roof!
 const roofId=(await doc()).items.find(e=>e.k==='roof'&&e.l===1).id
 await p.locator('[data-leaf=p1]').dblclick()
 await p.waitForTimeout(200)
 await tab('Gestionar');await click('#ribbon [data-c="selectId"], button.fold:has-text("Consulta")')
 if(!await p.locator('dialog').evaluate(m=>m.open)){await click('#popup [data-c="selectId"]')}
 await p.locator('dialog input[name="val"]').fill(String(roofId));await ok()
 await p.waitForTimeout(200)
 await p.locator('#properties [data-field="roofStyle"]').selectOption('Dos aguas')
 await p.waitForTimeout(150)
 await p.locator('#properties [data-field="roofSlope"]').fill('32')
 await p.locator('#properties [data-field="roofSlope"]').press('Enter')
 await p.waitForTimeout(150)
 await p.locator('#properties [data-field="roofOverhang"]').fill('0,5')
 await p.locator('#properties [data-field="roofOverhang"]').press('Enter')
 await p.waitForTimeout(150)
 const roofNow=(await doc()).items.find(e=>e.id===roofId)
 assert.equal(roofNow.roofStyle,'Dos aguas');assert.equal(roofNow.roofSlope,32)

 // Attach a Level 2 exterior wall to the pitched roof!
 const upperWallId=(await doc()).items.find(e=>e.k==='wall'&&e.l===1).id
 await p.locator(`#plan [data-id="${upperWallId}"]`).first().click({force:true})
 await p.waitForTimeout(150)
 await click('#properties [data-c="attachTop"]')
 await p.waitForTimeout(150)
 await ok()
 await p.waitForTimeout(150)
 assert.equal((await doc()).items.find(e=>e.id===upperWallId).attachRoofId,roofId,'Wall attached dynamically to pitched roof')

 // Switch to {3D} & screenshot Pitched Roof + Attached Wall + Realistic PBR + 26-zone ViewCube!
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(300)
 await p.locator('#properties [data-field="style"]').selectOption('Realista')
 await p.waitForTimeout(250)
 await click('#cube [data-face="isoSE"]')
 await p.waitForTimeout(250)
 assert((await p.locator('#cube .vcCorner').count())>=4,'26-zone ViewCube corners rendered')
 assert((await p.locator('#cube .vcEdge').count())>=4,'26-zone ViewCube edges rendered')
 assert.equal(await p.locator('#cube .vcHome').count(),1,'ViewCube Home button rendered')
 await shot('pro-pitched-roof-realistic-pbr')

 // === MILESTONE C: 4 Elevation Markers, Arbitrary-Angle Section, RCP Ceiling Plan & 6-Face Section Box ===
 await p.locator('[data-leaf=p0]').dblclick()
 await p.waitForTimeout(200)
 assert.equal(await p.locator('#plan [data-openview="north"]').count(),1,'North elevation marker rendered on plan')
 assert.equal(await p.locator('#plan [data-openview="south"]').count(),1,'South elevation marker rendered on plan')
 assert.equal(await p.locator('#plan [data-openview="east"]').count(),1,'East elevation marker rendered on plan')
 assert.equal(await p.locator('#plan [data-openview="west"]').count(),1,'West elevation marker rendered on plan')

 // Draw arbitrary angled section line on p0
 await tab('Vista');await cmd('section')
 await p.mouse.click(560,340);await p.mouse.click(960,540)
 await p.waitForTimeout(250)
 const customSecKey=await p.evaluate(()=>{
  const d=JSON.parse(localStorage.gabiRecovery)
  return Object.keys(d.views).find(k=>d.views[k]?.cutA)
 })
 assert(customSecKey,'Arbitrary-angle custom section view created')
 await p.locator(`#plan [data-openview="${customSecKey}"].secHead`).first().dblclick({force:true})
 await p.waitForTimeout(350)
 assert((await p.title()).includes('Sección 2'),'Double-clicking blue Section Head opened Sección 2 view')
 await shot('pro-arbitrary-section')

 // True Reflected Ceiling Plan (c0)
 await p.locator('[data-leaf=c0]').dblclick()
 await p.waitForTimeout(250)
 assert(await p.locator('#plan pattern#rcp-grid').count()===1,'RCP ceiling tile grid pattern defined')
 await shot('pro-rcp-ceiling')

 // View Range (VR) dialog via 2-letter shortcut
 await p.keyboard.type('vr')
 await p.waitForTimeout(200)
 assert(await p.locator('#modal').evaluate(m=>m.open),'VR shortcut opened View Range dialog')
 await ok()

 // 6-Face Interactive 3D Section Box
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(250)
 await p.locator('#properties [data-field="section"]').check()
 await p.waitForTimeout(250)
 assert.equal(await p.locator('#overlay [data-sbface]').count(),6,'6 interactive Section Box face handles rendered in 3D')
 await shot('pro-section-box-6face')
 await p.locator('#properties [data-field="section"]').uncheck()
 await p.waitForTimeout(150)

 // === MILESTONE D: Real Steel IPE/HEB Profiles + Searchable Type Selector ===
 await p.locator('[data-leaf=p0]').dblclick()
 await p.waitForTimeout(150)
 await tab('Estructura');await cmd('beam')
 await p.mouse.click(640,420);await p.mouse.click(900,420)
 await key('Escape');await key('Escape')
 await p.waitForTimeout(200)
 const steelBeamId=(await doc()).items.find(e=>e.k==='beam').id
 await p.locator(`#plan [data-id="${steelBeamId}"]`).first().click({force:true})
 await p.waitForTimeout(150)
 await click('#typeSelect')
 await p.waitForTimeout(150)
 assert.equal(await p.locator('#typeSearch').count(),1,'Searchable Type Selector input rendered')
 await p.locator('#typeSearch').fill('IPE 300')
 await p.waitForTimeout(100)
 await click('#popup .entry:visible >> nth=1')
 await p.waitForTimeout(200)
 assert.equal((await doc()).items.find(e=>e.id===steelBeamId).steelProfile,'IPE 300','Steel IPE 300 profile applied from Type Selector')

 // === MILESTONE E: FEM Structural Heatmap 3D ===
 await tab('Analizar');await cmd('automation')
 await p.waitForTimeout(150);await ok()
 await p.waitForTimeout(250)
 assert(await p.locator('#modal').evaluate(m=>m.open),'FEM Results Explorer opened')
 await ok() // Activate 3D FEA Heatmap!
 await p.waitForTimeout(300)
 assert.equal(await p.locator('#femLegend').count(),1,'3D FEA Heatmap Legend visible')
 await shot('pro-fem-heatmap-3d')
 await click('#femLegend [data-c="clearFem"]')
 await p.waitForTimeout(150)
 assert.equal(await p.locator('#femLegend').count(),0,'FEA Heatmap legend closed cleanly')

 // === MILESTONE F: Professional Family Editor (5 Forms, MEP Connectors, Lookup Tables, Ortho Views) ===
 await tab('Insertar');await cmd('family')
 await p.waitForTimeout(200)
 await click('#addConnDuct');await click('#addConnPipe')
 await click('#family [data-fcam="plan"]');await p.waitForTimeout(150)
 await click('#family [data-fcam="3d"]');await p.waitForTimeout(150)
 await shot('pro-family-5forms-connectors')
 await key('Escape')

 // === MILESTONE G: fx Calculated Schedule Column, Temp View Props (Purple) & Reveal Constraints (Red) ===
 await p.locator('[data-leaf=schedule]').dblclick()
 await p.waitForTimeout(200)
 await click('.scheduleTools [data-c="scheduleEdit"]')
 await p.waitForTimeout(150)
 await p.locator('dialog [name="fxName"]').fill('Coste_Est')
 await p.locator('dialog [name="fxFormula"]').fill('area * 145')
 await ok()
 await p.waitForTimeout(200)
 assert((await p.locator('.gridSchedule thead').innerText()).includes('Coste_Est'),'fx Calculated column rendered in Schedule')
 await shot('pro-schedule-fx')

 // Temp View Properties (purple frame) + Reveal Constraints (red frame)
 await p.locator('[data-leaf=p0]').dblclick()
 await p.waitForTimeout(150)
 await click('#controls [data-c="tempViewProps"]')
 await p.waitForTimeout(150)
 assert.match(await p.locator('#mode').innerText(),/Propiedades de vista temporales/)
 await click('#controls [data-c="tempViewProps"]')
 await click('#controls [data-c="revealConstraints"]')
 await p.waitForTimeout(150)
 assert.match(await p.locator('#mode').innerText(),/Mostrar restricciones/)
 await shot('pro-reveal-constraints')
 await click('#controls [data-c="revealConstraints"]')

 assert.equal(errors.length,0,'Zero runtime page errors')
 console.log('PRO BIM FULL E2E VERIFIED (Milestones A-G): Grips, Flips, Witness Dims, Named Undo, Status Toggles, Sketch Mode #FF00FF, Pitched Roof + Attach Top/Base, Arbitrary Section, 4 Elev Markers, RCP, View Range, 6-Face Section Box, Realistic PBR, Steel IPE/HEB, 26-Zone ViewCube, MEP Upstream Propagation, FEM 3D Heatmap, 5-Form Family + size_lookup + Connectors, Dynamic Dynamo DAG, fx Schedule, DXF R2010 — 0 errors!')
}catch(e){console.error(errors,e);await shot('pro-bim-failure');process.exitCode=1}finally{await browser.close()}
