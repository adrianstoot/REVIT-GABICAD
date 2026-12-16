import {launch} from './preview.mjs'
import {blank,add,make,validate} from './src/model.js'
import {applyLayers} from './src/layers.js'
import {schedule} from './src/schedules.js'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const d=blank('Prueba')
const w=add(d,make('wall',0,{a:[0,0],b:[5,0]}))
add(d,make('door',0,{host:w.id,t:2,w:1,h:2,a:[2,0]}))
applyLayers(w,[{mat:'Hormigón',fn:'Estructura',t:.2},{mat:'Enlucido blanco',fn:'Acabado 1',t:.01}])
validate(d)
const state={phase:'Nueva construcción',phaseFilter:'Mostrar todo'}
const table=schedule(d,state,true,'quant')
assert.equal(table.records,3)
assert.equal(table.total[table.cols.indexOf('volume')],'2,7300')
assert.equal(table.values.find(v=>v.cells.includes('Hormigón')).cells[table.cols.indexOf('area')],'13,000')
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(5000)
const click=s=>p.locator(s).first().click(),key=k=>p.keyboard.press(k),accept=()=>click('dialog .primary')
try{
 const open=p.waitForEvent('filechooser')
 await key('Control+o');await (await open).setFiles('examples/Muro armado.gbi')
 await p.waitForTimeout(500)
 await p.locator('[data-leaf=quant]').dblclick()
 assert.equal(await p.locator('#special tbody tr').count(),3)
 await click('.scheduleTools [data-c=scheduleEdit]')
 await p.locator('dialog [name=category]').selectOption('Armadura estructural')
 await p.locator('dialog [name=itemize]').uncheck()
 await p.locator('dialog [name=by]').selectOption('length')
 await p.locator('dialog [name=op]').selectOption('Mayor que')
 await p.locator('dialog [name=search]').fill('200,5')
 await click('.scheduleForm .list div:first-child [data-shift="1"]')
 await shot('schedule-dialog')
 await accept()
 assert.equal(await p.locator('#special tbody tr').count(),1)
 await click('.scheduleTools [data-c=duplicate]')
 await p.locator('dialog [name=val]').fill('Medición de armadura')
 await accept()
 assert.equal(await p.locator('#special tbody tr').count(),1)
 assert.match(await p.locator('#special tbody').innerText(),/284,444/)
 await shot('schedule-rebar')
 const wait=p.waitForEvent('download')
 await click('.scheduleTools [data-c=csv]')
 const file=await wait
 const csv=await fs.readFile(await file.path(),'utf8')
 const visible=await p.locator('.gridSchedule tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,t=>t.innerText.replace(/ [▼▲]$/,'').trim())))
 assert.equal(csv.replace(/^\uFEFF/,''),visible.map(r=>r.map(c=>'"'+c+'"').join(';')).join('\r\n'))
 await p.locator('[data-leaf=schedule]').dblclick()
 await p.locator('[data-notes="1001"]').fill('Muro exterior')
 await key('Tab')
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery).items[0].notes),'Muro exterior')
 assert.equal(errors.length,0)
 console.log('Campos, filtros, agrupación, copia independiente, cantidades, edición y CSV verificados.')
}catch(e){console.error(errors,e);await shot('failedSchedule');process.exitCode=1}finally{await browser.close()}
