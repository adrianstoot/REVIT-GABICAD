import {launch} from './preview.mjs'
import {demo,add,make,validate} from './src/model.js'
import {circuitTotals} from './src/circuits.js'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const project=demo()
project.ifcKey='b35732114a96'
project.name='Instalaciones · Alumbrado'
project.activeView='mep'
project.circuits=[]
for(let level=0;level<2;level++){
 const panel=add(project,make('panel',level,{a:[4.8,-1.395],mark:'CD-0'+(level+1),serviceDemo:true}))
 for(let i=0;i<2;i++){
  const ids=project.items.filter(e=>e.k==='light'&&e.l===level&&Number(e.a[0]>0)===i).map(e=>e.id)
  project.circuits.push({id:++project.seq,system:'Alumbrado',panel:panel.id,name:'Iluminación '+['oeste','este'][i],ids,slot:i+1,poles:1,voltage:230})
 }
}
validate(project)
assert.equal(circuitTotals(project,project.circuits[0]).watts,96)
const overlap=structuredClone(project)
overlap.circuits[0].poles=2
assert.throws(()=>validate(overlap),/ocupada/)
const dupe=structuredClone(project)
dupe.circuits[1].ids=dupe.circuits[0].ids
assert.throws(()=>validate(dupe),/asignado/)
const orphan=structuredClone(project)
orphan.items=orphan.items.filter(e=>e.id!==orphan.circuits[0].panel)
validate(orphan);assert.equal(orphan.circuits[0].panel,null)
await fs.writeFile('examples/Alumbrado.gbi',JSON.stringify(project))
process.env.W='1920'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(5000)
const click=s=>p.locator(s).first().click(),key=k=>p.keyboard.press(k),accept=()=>click('dialog .primary')
try{
 const open=p.waitForEvent('filechooser')
 await key('Control+o');await (await open).setFiles('examples/Alumbrado.gbi')
 await p.waitForTimeout(500)
 await click('[data-tab=Analizar]')
 if(!await p.locator('#ribbon [data-c=panels]').count())await click('button.fold:has-text("Informes")')
 await click('[data-c=panels]:visible')
 assert.match(await p.locator('.panelRows tfoot').textContent(),/192,0/)
 await shot('panel')
 await click('[data-editc="0"]')
 await p.locator('dialog input[name=slot]').fill('2')
 await accept()
 await p.waitForFunction(()=>document.querySelector('dialog .error')?.innerText.includes('ocupada'))
 await p.locator('dialog input[name=slot]').fill('3')
 await click('#noLoads')
 await p.locator('#powerLoads input').first().check()
 await accept()
 await p.waitForSelector('.panelRows tfoot')
 assert.match(await p.locator('.panelRows tfoot').textContent(),/120,0/)
 await click('#newCircuit')
 await p.locator('#powerLoads input').first().check()
 await p.locator('dialog [name=name]').fill('Circuito de prueba')
 await shot('newcircuit')
 await accept()
 await p.waitForSelector('.panelRows tfoot')
 assert.match(await p.locator('.panelRows tfoot').textContent(),/144,0/)
 const wait=p.waitForEvent('download')
 await click('#savePanel')
 assert.match(await fs.readFile(await (await wait).path(),'utf8'),/Circuito de prueba/)
 await click('[data-power="2"]')
 const doc=await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery))
 assert.equal(doc.circuits.length,5)
 assert.equal(errors.length,0)
 console.log('Cuadros, asociación, edición de circuitos, conflictos, totales y CSV verificados.')
}catch(e){console.error(errors,e);await shot('failedPower');process.exitCode=1}finally{await browser.close()}
