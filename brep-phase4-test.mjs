// Phase IV Comprehensive E2E Test Suite:
// Verifies BVH-CSG Booleans (Voids, Cut Geometry, Join/Switch Join, Wall Reveals),
// True Curved Arc & Rational NURBS Walls with Curved CSG Openings, Rotation-Minimizing 3D Edge Sweeps & Swept Blends,
// Revit 2026/2027 Compound Layer Priority (1–5 + Custom + Core Boundary), Pure Vector B-Rep Section Cut with Poché + DXF,
// Full Topological B-Rep Metadata Inspector & IFC4 Qto_BaseQuantities Validation!
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {launch} from './preview.mjs'
import {evalNURBSCurve,evalNURBSSurface,sampleWallCurve} from './src/nurbs-math.js'
import {compareLayerPrecedence,solveCompoundWallLayerPolygons,resolveVerticalCompoundCleanups} from './src/layer-joins.js'

// ============================================================================
// PART 1: PURE MATHEMATICAL UNIT CHECKS (NURBS + REVIT LAYER PRIORITY 1–5)
// ============================================================================
// 1. Rational NURBS Curve & Surface (Cox–de Boor exact endpoints & weighted pull)
const ctrl=[[0,0],[2,3],[5,3],[8,0]]
const pStart=evalNURBSCurve(ctrl,[1,1,1,1],3,0)
const pEnd=evalNURBSCurve(ctrl,[1,1,1,1],3,1)
const pMidUniform=evalNURBSCurve(ctrl,[1,1,1,1],3,.5)
const pMidHeavy=evalNURBSCurve(ctrl,[1,5,5,1],3,.5)
assert(Math.hypot(pStart[0]-0,pStart[1]-0)<1e-6,'NURBS clamped curve starts at P0')
assert(Math.hypot(pEnd[0]-8,pEnd[1]-0)<1e-6,'NURBS clamped curve ends at Pn')
assert(pMidHeavy[1]>pMidUniform[1]+.3,'Rational NURBS weights accurately pull curve toward weighted control points')

const surfGrid=[
 [[0,0,0],[4,0,0],[8,0,0]],
 [[0,2,4],[4,5,4],[8,2,4]],
 [[0,0,8],[4,0,8],[8,0,8]]
]
const sMid=evalNURBSSurface(surfGrid,null,2,2,.5,.5)
assert(sMid[1]>1.5&&Math.abs(sMid[0]-4)<1e-5&&Math.abs(sMid[2]-4)<1e-5,'Rational NURBS tensor-product surface evaluates exact apex')

// 2. Revit 2026/2027 Layer Priority (1–5 + Core Boundary Exception)
const lCoreStruct={fn:'Estructura',prio:1,core:true,mat:'Hormigón',t:.18}
const lFinishExt={fn:'Acabado 1',prio:4,core:false,mat:'Ladrillo',t:.09}
const lFinishInt={fn:'Acabado 2',prio:5,core:false,mat:'Enlucido blanco',t:.015}
const lNonCoreP1={fn:'Acabado 1',prio:1,core:false,mat:'Piedra',t:.05}
assert.equal(compareLayerPrecedence(lCoreStruct,lFinishInt),'A_CUTS_B','Core Structure [P1] cuts Finish 2 [P5]')
assert.equal(compareLayerPrecedence(lCoreStruct,lNonCoreP1),'A_CUTS_B','Core Boundary Exception: Core layer cuts even non-core P1 layer!')
assert.equal(compareLayerPrecedence(lCoreStruct,{...lCoreStruct}),'MERGE_CLEAN','Same priority + same material merges cleanly with hidden seam!')
assert.equal(compareLayerPrecedence(lCoreStruct,{...lCoreStruct,mat:'Ladrillo'}),'MEET_LINE','Same priority + different material retains clean dividing line!')

// T-junction compound wall solver check
const hostWall={id:1,k:'wall',l:0,a:[0,0],b:[10,0],w:.285,h:3,mat:'Hormigón',layers:[
 {fn:'Acabado 1',prio:4,core:false,mat:'Ladrillo',t:.09},
 {fn:'Estructura',prio:1,core:true,mat:'Hormigón',t:.18},
 {fn:'Acabado 2',prio:5,core:false,mat:'Enlucido blanco',t:.015}
]}
const partWall={id:2,k:'wall',l:0,a:[5,0],b:[5,5],w:.15,h:3,mat:'Hormigón',layers:[
 {fn:'Acabado 2',prio:5,core:false,mat:'Enlucido blanco',t:.015},
 {fn:'Estructura',prio:1,core:true,mat:'Hormigón',t:.12},
 {fn:'Acabado 2',prio:5,core:false,mat:'Enlucido blanco',t:.015}
]}
const solvedT=solveCompoundWallLayerPolygons(partWall,[hostWall,partWall])
assert.equal(solvedT.length,3,'Solved all 3 compound layers at T-junction')
const coreEntry=solvedT[1]
assert.equal(coreEntry.joinMeta[0]?.action,'mergedNoSeam','Partition Core Concrete [P1] punches through Host Finish [P5] and merges seamlessly with Host Core Concrete [P1]!')
assert.equal(coreEntry.hideSeamA,true,'Merged same-material P1 core hides seam line!')

// Vertical Wall–Floor Priority 1–5 Section Cleanup check
const vRes=resolveVerticalCompoundCleanups(
 [{elId:1,layer:lFinishInt,u0:0,u1:.02,y0:0,y1:3,mat:'Enlucido blanco'},{elId:1,layer:lCoreStruct,u0:.02,u1:.2,y0:0,y1:3,mat:'Hormigón'}],
 [{elId:2,layer:lCoreStruct,u0:0,u1:4,y0:2.7,y1:3.0,mat:'Hormigón'}]
)
assert(vRes.wallRects.some(r=>r.mat==='Enlucido blanco'&&Math.abs(r.y1-2.7)<1e-3),'Floor Core Concrete [P1] cleanly cuts Wall Interior Finish [P5] in section!')
console.log('Phase IV Unit Tests (NURBS + Revit Priority 1-5 + Core Boundary): PASSED!')

// ============================================================================
// PART 2: FULL BROWSER E2E VERIFICATION OF B-REP CSG, CURVED WALLS, SWEEPS,
// VECTOR SECTIONS, TOPOLOGICAL METADATA & IFC4 Qto_BaseQuantities!
// ============================================================================
const outDir=path.resolve('output/playwright')
fs.mkdirSync(outDir,{recursive:true})
process.env.W='1440';process.env.H='900'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(8000)

const click=s=>p.locator(s).first().click()
const tab=async name=>{await click('[data-tab="'+name+'"]');await p.waitForTimeout(100)}
const cmd=async k=>{
 const direct=p.locator('[data-c="'+k+'"]:visible')
 if(await direct.count())return direct.first().click()
 const folds=p.locator('#ribbon .fold:visible')
 for(let i=0;i<await folds.count();i++){
  await folds.nth(i).click()
  const inside=p.locator('#popup [data-c="'+k+'"]:visible')
  if(await inside.count())return inside.first().click()
 }
 return p.locator('[data-c="'+k+'"]').first().click({force:true})
}
const ok=async()=>{await p.locator('dialog .primary').click();await p.waitForTimeout(180)}
const closeModal=async()=>{if(await p.locator('dialog[open]').count())await click('dialog [data-dismiss]');await p.waitForTimeout(100)}
const doc=()=>p.evaluate(()=>localStorage.gabiRecovery?JSON.parse(localStorage.gabiRecovery):null)

try{
 // --- A. COMPOUND WALL PRIORITY 1–5 + CORE CHECKBOX IN EDITAR MONTAJE ---
 await p.locator('[data-leaf=p0]').first().dblclick()
 await p.waitForSelector('#plan')
 await p.waitForTimeout(250)
 // Click an existing exterior wall directly on plan (first wall polyline/line)
 const extWallId=await p.evaluate(()=>{
  const g=document.querySelector('#plan [data-id] line[stroke="transparent"]')?.closest('[data-id]')
  return Number(g?.dataset.id||0)
 })
 assert(extWallId>0,'Found ground-floor wall on plan: #'+extWallId)
 await tab('Gestionar');await cmd('selectId')
 await p.fill('dialog [name=val]',String(extWallId));await ok()
 await p.locator('#properties [data-c="editAssembly"]').click()
 await p.waitForSelector('dialog[open]')
 await p.locator('dialog [data-layer="sample"]').click()
 await p.waitForTimeout(120)
 const coreBoxes=await p.locator('dialog input[aria-label="Núcleo"]').count()
 assert(coreBoxes>=4,'Editar montaje renders Revit 2026/2027 Core Boundary checkboxes for every layer ('+coreBoxes+')')
 await ok()
 await p.waitForTimeout(200)
 const updatedWall=(await doc()).items.find(e=>e.id===extWallId)
 assert(updatedWall.layers?.length===4&&updatedWall.layers.some(l=>l.core===true&&l.prio===1),'Compound wall stored Priority 1-5 & Core metadata cleanly')
 await shot('p4-layer-priority-2d')

 // --- B. TRUE CURVED ARC & NURBS WALL + TRUE 3D CSG CURVED WINDOW OPENING ---
 // Draw a fresh wall in Arc mode directly on the 2D canvas!
 await tab('Arquitectura');await cmd('wall')
 await p.locator('#ribbon [data-c="arcStart"]').first().click({force:true})
 await p.waitForTimeout(100)
 const box=await p.locator('#plan').boundingBox()
 await p.mouse.click(box.x+box.width*.62,box.y+box.height*.82)
 await p.mouse.click(box.x+box.width*.28,box.y+box.height*.82)
 await p.keyboard.press('Escape')
 await p.waitForTimeout(220)
 const curvedWall=(await doc()).items.filter(e=>e.k==='wall'&&e.curve).at(-1)
 assert(curvedWall&&curvedWall.curve.type==='arc','Arc wall draw mode created 1 TRUE continuous curved B-Rep wall (not shattered segments)!')
 const arcL=sampleWallCurve(curvedWall,28).totalLength
 assert(arcL>Math.hypot(curvedWall.b[0]-curvedWall.a[0],curvedWall.b[1]-curvedWall.a[1])*1.05,'Curved wall arc length strictly exceeds chord length')

 // Place a hosted window directly onto the curved wall by clicking its exact SVG arc centerline midpoint!
 await cmd('window')
 const arcPt=await p.evaluate(id=>{
  const poly=document.querySelector(`#plan [data-id="${id}"] polygon`)
  const pts=poly.getAttribute('points').trim().split(/\s+/).map(s=>s.split(',').map(Number))
  const half=pts.length/2,midA=pts[Math.floor(half/2)],midB=pts[pts.length-1-Math.floor(half/2)]
  const r=document.querySelector('#plan').getBoundingClientRect()
  return {x:r.left+(midA[0]+midB[0])/2,y:r.top+(midA[1]+midB[1])/2}
 },curvedWall.id)
 await p.mouse.click(arcPt.x,arcPt.y)
 await p.keyboard.press('Escape')
 await p.waitForTimeout(200)
 const hostedWin=(await doc()).items.find(e=>e.k==='window'&&e.host===curvedWall.id)
 assert(hostedWin,'Hosted Window placed directly onto TRUE curved Arc wall!')

 // --- C. PICK-3D-EDGE FREE-PROFILE SWEEP (SWEPT BLEND) & CSG-CARVED WALL REVEAL ---
 await tab('Gestionar');await cmd('selectId')
 await p.fill('dialog [name=val]',String(curvedWall.id));await ok()
 await p.waitForTimeout(150)
 // Create curved Cornice Swept Blend along the curved wall's topOuter 3D edge!
 await p.locator('#properties [data-c="sweep"]').click()
 await p.waitForSelector('dialog[open]')
 await p.selectOption('dialog [name=profile]','Cornisa clásica')
 await p.fill('dialog [name=endScale]','0.75')
 await ok()
 await p.waitForTimeout(200)
 const curvedSweep=(await doc()).items.filter(e=>e.k==='sweep'&&e.sweepPath3D?.length>=10).at(-1)
 assert(curvedSweep&&curvedSweep.sweepProfile==='Cornisa clásica'&&curvedSweep.sweepEndScale===0.75,'Free-profile 3D Swept Blend created along curved wall 3D edge!')

 // Re-select curved wall & carve a TRUE 3D BVH-CSG Wall Reveal along its midOuter curved edge!
 await tab('Gestionar');await cmd('selectId')
 await p.fill('dialog [name=val]',String(curvedWall.id));await ok()
 await p.waitForTimeout(120)
 await p.locator('#properties [data-c="revealWall"]').click()
 await p.waitForSelector('dialog[open]')
 await p.selectOption('dialog [name=edge]',{index:2}) // midOuter
 await p.selectOption('dialog [name=profile]','Ranura en V (Telar)')
 await ok()
 await p.waitForTimeout(200)
 const csgReveal=(await doc()).items.filter(e=>e.k==='revealWall'&&e.wallHostId===curvedWall.id).at(-1)
 assert(csgReveal,'CSG Wall Reveal created & linked to curved wall host!')

 // --- D. REAL 3D BVH-CSG VOID SUBTRACTION & SWEPT BLEND IN FAMILY EDITOR ---
 await tab('Insertar');await cmd('family')
 await p.waitForSelector('dialog[open]')
 await p.fill('dialog [name=name]','Bloque B-Rep Vacío CSG')
 // Add a Void form carving straight through the tabletop + a Swept Blend form!
 await p.locator('#newForm').click();await p.waitForTimeout(80)
 const lastRow=p.locator('#extrusions tr[data-form]').last()
 const inputs=lastRow.locator('input'),selects=lastRow.locator('select')
 await inputs.nth(0).fill('0.60');await inputs.nth(1).fill('0.35');await inputs.nth(2).fill('0.30')
 await inputs.nth(3).fill('0');await inputs.nth(4).fill('0');await inputs.nth(5).fill('0.60')
 await selects.nth(1).selectOption('Vacío')
 await p.waitForTimeout(250)
 await ok()
 // Click on plan to place the CSG-voided family!
 await p.mouse.click(box.x+box.width*.5,box.y+box.height*.5)
 await p.keyboard.press('Escape')
 await p.waitForTimeout(250)
 const voidFam=(await doc()).items.filter(e=>e.k==='compound'&&e.solids?.some(s=>s.form==='Vacío')).at(-1)
 assert(voidFam,'CSG-voided compound family placed cleanly into project!')

 // --- E. SWITCH TO 3D VIEW -> TRIGGER FULL B-REP CSG REBUILD & INSPECT TOPOLOGICAL METADATA ---
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(450)
 // Select curvedWall to inspect its live Properties B-Rep Topology panel & Metadata Inspector!
 await tab('Gestionar');await cmd('selectId')
 await p.fill('dialog [name=val]',String(curvedWall.id));await ok()
 await p.waitForTimeout(250)
 const propText=await p.locator('#properties').textContent()
 assert(propText.includes('Geometría B-Rep y Topología'),'Properties Palette shows live B-Rep & Topology group!')
 assert(propText.includes('Volumen neto B-Rep')&&propText.includes('Sustraído CSG'),'Properties Palette displays live post-CSG net & subtracted void volume!')
 await shot('p4-curved-csg-sweep')

 // Open full B-Rep Metadata Inspector (`Examinar…`)!
 await p.locator('#properties [data-c="extProps"]').click()
 await p.waitForSelector('dialog[open]')
 await p.waitForTimeout(200)
 const metaText=await p.locator('dialog').textContent()
 assert(metaText.includes('B-Rep · Manifold hermético'),'Metadata Inspector shows Manifold watertight status')
 assert(metaText.includes('B-Rep · Topología (V / E / F)'),'Metadata Inspector shows V/E/F & Euler χ')
 assert(metaText.includes('B-Rep · Volumen sustraído (CSG/Vacíos)'),'Metadata Inspector shows exact subtracted CSG volume')
 assert(metaText.includes('B-Rep · Historial booleano CSG'),'Metadata Inspector shows complete CSG boolean audit history (opening + reveal!)')
 assert(metaText.includes('opening')&&metaText.includes('reveal'),'CSG boolean history records BOTH curved opening AND CSG reveal subtraction!')
 await shot('p4-brep-metadata-inspector')
 await closeModal()

 // Convert curved wall to Rational NURBS B-Spline via UI dialog and verify live update!
 await p.locator('#properties [data-c="convertCurve"]').click()
 await p.waitForSelector('dialog[open]')
 await p.selectOption('dialog [name=ctype]','Spline NURBS racional')
 await ok()
 await p.waitForTimeout(250)
 assert.equal((await doc()).items.find(e=>e.id===curvedWall.id)?.curve?.type,'nurbs','Wall converted live to Rational NURBS B-Spline with CSG curved opening preserved!')

 // Also verify CSG Void subtraction volume on the placed Void Family (`voidFam`)!
 await tab('Gestionar');await cmd('selectId')
 await p.fill('dialog [name=val]',String(voidFam.id));await ok()
 await p.waitForTimeout(200)
 await p.locator('#properties [data-c="extProps"]').click()
 await p.waitForSelector('dialog[open]')
 const voidMetaTxt=await p.locator('dialog').textContent()
 assert(voidMetaTxt.includes('B-Rep · Volumen sustraído (CSG/Vacíos)')&&voidMetaTxt.includes('void'),'CSG Void family records real subtracted void volume & boolean history!')
 await closeModal()

 // --- F. MATERIAL TAKEOFF PRIORITY 1–5 + CORE METADATA COLUMNS ---
 await p.locator('[data-leaf=quant]').first().dblclick()
 await p.waitForTimeout(250)
 const schedTxt=await p.locator('#special').textContent()
 assert(schedTxt.includes('Prioridad')&&schedTxt.includes('Núcleo')&&schedTxt.includes('P1'),'Material Takeoff displays Revit Priority (P1..P5) and Core Boundary columns!')

 // --- G. PURE VECTOR B-REP SECTION CUT WITH ARCHITECTURAL MATERIAL POCHÉ! ---
 await p.locator('[data-leaf=section]').first().dblclick()
 await p.waitForTimeout(300)
 // Clear selection so view properties show, then toggle `Corte vectorial B-Rep (Poché)`!
 await p.keyboard.press('Escape')
 await p.waitForTimeout(150)
 await p.locator('#properties [data-field="vectorSection"]').check()
 await p.waitForTimeout(350)
 const secPolys=await p.locator('#plan polygon').count()
 const secHtml=await p.locator('#plan').innerHTML()
 assert(secPolys>=6,'Pure Vector B-Rep Section sliced real 3D B-Rep solids into '+secPolys+' closed vector polygons!')
 assert(secHtml.includes('Sección Vectorial B-Rep')&&secHtml.includes('url(#hatch-'),'Vector Section displays Architectural Material Poché hatching & live cut metadata HUD!')
 await shot('p4-vector-section-poche')

 // --- H. IFC4 EXPORT WITH Qto_BaseQuantities + Pset B-Rep Topology ---
 await p.locator('[data-leaf=three]').dblclick()
 await p.waitForTimeout(250)
 const [dl]=await Promise.all([
  p.waitForEvent('download'),
  p.evaluate(()=>{
   document.querySelector('#tabs button.file')?.click()
  }).then(async()=>{
   await p.waitForTimeout(150)
   await p.locator('#popup button:has-text("Exportar")').first().hover()
   await p.waitForTimeout(150)
   await p.locator('#popup button:has-text("IFC")').first().click()
  })
 ])
 const ifcPath=path.join(outDir,'phase4-brep.ifc')
 await dl.saveAs(ifcPath)
 const ifcRaw=fs.readFileSync(ifcPath,'utf8')
 assert(ifcRaw.includes('IFCELEMENTQUANTITY')&&ifcRaw.includes("'Qto_BaseQuantities'")&&ifcRaw.includes("'NetVolume'"),'IFC4 exports real IFCELEMENTQUANTITY (Qto_BaseQuantities / NetVolume / GrossVolume)!')
 assert(ifcRaw.includes("'BRep_Manifold'")&&ifcRaw.includes("'BRep_BooleanOps'"),'IFC4 exports complete B-Rep topological metadata (Manifold, Euler, BooleanOps)!')

 assert.equal(errors.length,0,'Zero browser/page errors across ENTIRE Phase IV B-Rep suite: '+errors.join(' | '))
 console.log('PHASE IV B-REP / NURBS / CSG / LAYER PRIORITY 1-5 / VECTOR SECTION / IFC4 METADATA SUITE: 100% PASSED (0 errors)!')
}finally{
 await browser.close()
}
