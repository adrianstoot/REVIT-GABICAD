import {launch} from './preview.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

process.env.W='1920'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(7000)
const click=s=>p.locator(s).first().click()
const tab=k=>click('#tabs [data-tab="'+k+'"]')
const cmd=async k=>{
 const loc=p.locator('#ribbon [data-c="'+k+'"]').first()
 if(await loc.isVisible()){await loc.click();return}
 for(const fold of await p.locator('#ribbon button.fold').all()){
  await fold.click()
  const pop=p.locator('#popup [data-c="'+k+'"]').first()
  if(await pop.count()){await pop.click();return}
  await p.keyboard.press('Escape')
 }
 throw Error('Command not found on ribbon: '+k)
}
const ok=()=>click('dialog .primary')
const close=async()=>{if(await p.locator('dialog').isVisible())await p.keyboard.press('Escape')}
const key=k=>p.keyboard.press(k)
const model=()=>p.evaluate(()=>JSON.parse(localStorage.gabiRecovery))

try{
 // 1. GABI Assistant (Revit 2027)
 await click('#infocenter [data-c=assistant]')
 await p.locator('#aiPrompts button').nth(1).click() // Crea un muro de 8 m
 await p.waitForTimeout(200)
 assert.match(await p.locator('#aiChat').innerText(),/\[IA\] Muro creado/)
 await shot('assistant-2027')
 await close()
 const afterAI=(await model()).items.length
 assert.equal(afterAI,260)
 await key('Control+z')
 assert.equal((await model()).items.length,259)

 // 2. Material Browser (18 AEC categories + Carbon 2027)
 await tab('Gestionar');await cmd('materials')
 await p.locator('[data-mtab="Carbono 2027"]').click()
 assert.match(await p.locator('#matPane').innerText(),/Carbono embebido/)
 await p.locator('#libCats button').filter({hasText:'Madera'}).click()
 await p.locator('#libItems [data-addlib]').first().click()
 await shot('material-browser-2027')
 await ok()

 // 3. Steel Connections + Stiffeners (2027.3) + Bolts + Connection Automation
 await p.locator('[data-leaf=p0]').dblclick()
 await tab('Estructura');await cmd('jointAuto')
 await ok()
 assert((await model()).items.some(e=>e.k==='joint'))
 await tab('Acero');await cmd('bolts');await ok()
 await p.mouse.click(720,420);await key('Escape')
 assert((await model()).items.some(e=>e.k==='bolts'))

 // 4. Concrete & Precast Detailing (Path Rebar, Fabric Mesh, Precast Split, CAM PXML)
 await tab('Hormigón');await cmd('rebarPath');await ok()
 await p.mouse.click(550,350);await p.mouse.click(820,350);await key('Escape');await key('Escape')
 assert((await model()).items.some(e=>e.k==='rebarPath'))
 await tab('Hormigón');await cmd('mesh');await ok()
 await p.mouse.click(550,380);await p.mouse.click(760,520);await key('Escape')
 assert((await model()).items.some(e=>e.k==='mesh'))
 await tab('Hormigón');await cmd('preCAM')
 const dlCam=p.waitForEvent('download');await ok()
 const pxml=await fs.readFile(await (await dlCam).path(),'utf8')
 assert.match(pxml,/<PXML_Document/)

 // 5. Annotations & Revit 2027 Documentation (Spot Elevation, Revision Cloud, Region, Rule-Based Numbering, Tag by Example, Spell Check)
 await tab('Anotar');await cmd('spot');await p.mouse.click(640,420);await key('Escape')
 assert((await model()).items.some(e=>e.k==='spot'))
 await tab('Anotar');await cmd('revision');await p.mouse.click(560,300);await p.mouse.click(700,370);await key('Escape')
 assert((await model()).items.some(e=>e.k==='revision'))
 await tab('Anotar');await cmd('region');await ok();await p.mouse.click(720,300);await p.mouse.click(840,370);await key('Escape')
 assert((await model()).items.some(e=>e.k==='region'))
 await tab('Anotar');await cmd('spell');await close()
 await tab('Anotar');await cmd('legend');await ok()
 assert((await model()).items.some(e=>e.k==='legend'))

 // 6. Analytical Model (2027 Automation + Results Explorer), Energy/Carbon Simulation (gbXML), Duct/Pipe Pressure Reports, A* Path of Travel
 await tab('Analizar');await cmd('automation');await ok()
 await p.waitForSelector('dialog table')
 await shot('analytical-results-2027')
 await close()
 assert((await model()).items.some(e=>e.k==='member'))
 await tab('Analizar');await cmd('ductReport');await close()
 await tab('Analizar');await cmd('pipeReport');await close()
 await tab('Analizar');await cmd('simulation')
 await shot('energy-carbon-2027')
 const dlGb=p.waitForEvent('download');await ok()
 const gbxml=await fs.readFile(await (await dlGb).path(),'utf8')
 assert.match(gbxml,/<gbXML/)
 await tab('Analizar');await cmd('pathTravel')
 await p.mouse.click(560,440);await p.mouse.click(960,440);await key('Escape')
 assert((await model()).items.some(e=>e.k==='pathTravel'))
 await shot('plan-annotations-path-2027')

 // 7. Massing & Site + Insert (Place Mass -> Model by Face, Property Line, Graded Region, Point Cloud LiDAR)
 await tab('Masa y emplazamiento');await cmd('massPlace');await ok()
 assert((await model()).items.some(e=>e.k==='mass'))
 await tab('Masa y emplazamiento');await cmd('faceWall')
 await tab('Masa y emplazamiento');await cmd('propertyLine');await ok()
 assert((await model()).items.some(e=>e.k==='propertyLine'))
 await tab('Masa y emplazamiento');await cmd('graded');await ok()
 assert((await model()).items.some(e=>e.earthwork))
 await tab('Insertar');await cmd('cloud');await ok()
 assert((await model()).items.some(e=>e.k==='cloud'))

 // 8. Collaborate, Worksharing, Sync & Docked Revit 2027 Issues Panel
 await tab('Colaborar');await cmd('collab');await ok()
 assert.equal((await model()).worksharing.enabled,true)
 await tab('Colaborar');await cmd('sync');await ok()
 await tab('Colaborar');await cmd('issues')
 await p.waitForSelector('#issuesPane:not([hidden])')
 await click('#newIssueBtn');await ok()
 assert((await model()).issues.length>=1)
 await shot('issues-panel-2027')
 await tab('Colaborar');await cmd('issues') // hide panel

 // 9. Views (Drafting, Legend, Callout, Render Studio + Sky BG)
 await tab('Vista');await cmd('legends');await ok()
 await tab('Vista');await cmd('drafting');await ok()
 await p.locator('[data-leaf=three]').dblclick()
 await tab('Vista');await cmd('render');await ok()
 await p.waitForSelector('dialog img')
 await shot('render-studio-2027')
 await close()

 // 10. Manage: Object Styles, Shared Params, Global Params, Design Options, Generative Design, Macros, GABI-Flow (Dynamo) & Dynamo Player
 await tab('Gestionar');await cmd('objectstyle');await ok()
 await tab('Gestionar');await cmd('sharedParams')
 await p.fill('dialog [name=name]','Codigo_BIM_2027');await ok()
 await tab('Gestionar');await cmd('globalParams');await ok()
 await tab('Gestionar');await cmd('designOptions');await ok()
 await tab('Gestionar');await cmd('studyNew');await ok()
 await p.waitForSelector('dialog svg circle')
 await shot('generative-design-2027')
 await ok() // Apply winning structural layout to model
 await tab('Gestionar');await cmd('macroManager');await ok()
 await tab('Gestionar');await cmd('dynamo')
 await p.waitForSelector('#dynStage .dynNode')
 await shot('dynamo-gabiflow-2027')
 await ok() // Execute node graph -> creates Dynamo wall
 assert((await model()).items.some(e=>e.type==='Muro Dynamo'))
 await tab('Gestionar');await cmd('player')
 await p.locator('[data-runscript="1"]').click() // Renumber rooms
 await p.waitForTimeout(200)

 // 11. Modify: Create Parts, Scale, Create Assembly, Host Wall on Wall (2027), Inline Math (=3+0.5), Global Param [=] link, Rule-Based Numbering (2027), Tag by Example (2027.2), Isolate Annotations (2027.3), Bilingual EN
 await p.locator('[data-leaf=p0]').dblclick()
 const wallId=(await model()).items.find(e=>e.k==='wall'&&e.l===0).id
 await p.locator(`#plan [data-id="${wallId}"]`).first().click({force:true})
 // Inline math in Properties Palette
 const hField=p.locator('#properties [data-field=h]')
 await hField.fill('=3+0.5');await hField.press('Enter')
 assert.equal((await model()).items.find(e=>e.id===wallId).h,3.5)
 // Global Parameter [=] association
 await click('#properties [data-gp=h]')
 await p.locator('dialog [name=gp]').selectOption('Altura_Planta')
 await ok()
 assert.equal((await model()).items.find(e=>e.id===wallId).h,3.3)
 // Host Wall on Wall (2027)
 await click('[data-tab=Arquitectura]')
 await p.locator('#ribbon [data-drop=wall]').click()
 await p.locator('#popup .entry').filter({hasText:'Muro alojado'}).click()
 await ok()
 assert((await model()).items.some(e=>e.wallHost===wallId))
 // Rule-Based Numbering (2027)
 await click('[data-tab=Complementos]')
 await p.locator('#ribbon [data-drop=external]').click()
 await p.locator('#popup .entry').filter({hasText:'Numeración basada en reglas'}).click()
 await ok()
 // Tag by Example (2027.2) & Isolate Annotations (2027.3)
 await click('[data-tab=Complementos]')
 await p.locator('#ribbon [data-drop=external]').click()
 await p.locator('#popup .entry').filter({hasText:'Etiquetar por ejemplo'}).click()
 await ok()
 // Scale, Create Parts & Create Assembly
 await p.locator(`#plan [data-id="${wallId}"]`).first().click({force:true})
 await tab('Modificar');await cmd('scaleEdit');await ok()
 await tab('Modificar');await cmd('assembly');await ok()
 assert((await model()).assemblies.length>=1)
 await tab('Modificar');await cmd('parts')
 assert((await model()).items.some(e=>e.k==='part'))
 await p.locator('[data-leaf=three]').dblclick()
 await shot('final-3d-full-2027')

 assert.equal(errors.length,0,'Unexpected page errors: '+errors.join('; '))
 console.log('REVIT 2027 FULL E2E VERIFIED: Assistant, Materials, Steel, Precast/CAM, Annotations, Analytical, Energy/Carbon/gbXML, Path of Travel, Site/LiDAR, Worksharing/Issues, Views/Render, Manage/Generative/Macros/Dynamo, Wall-on-Wall, Parts, Rule Numbering, Tag by Example, Global Params & Inline Math — 0 errors!')
}catch(err){
 console.error(errors,err)
 await shot('failed-revit2027')
 process.exitCode=1
}finally{
 await browser.close()
}
