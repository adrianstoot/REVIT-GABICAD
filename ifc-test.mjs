import {launch} from './preview.mjs'
import assert from 'node:assert/strict'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(10000)
const click=s=>p.locator(s).first().click(),cmd=k=>click('#backstage [data-c="'+k+'"]'),tab=k=>click('[data-tab="'+k+'"]'),key=k=>p.keyboard.press(k),accept=()=>click('dialog .primary')
try{
 if(process.env.MEP){await p.locator('[data-leaf=mep]').dblclick()}
 await click('.brand')
 await p.locator('#backstage .fileItems [data-c=export]').hover()
 const download=p.waitForEvent('download')
 await cmd('ifcOut')
 await (await download).saveAs(process.env.MEP?'output/playwright/mep.ifc':'examples/Casa del Lago.ifc')
 if(!process.env.MEP){
 await key('Control+n');await accept()
 await tab('Insertar')
 const picker=p.waitForEvent('filechooser')
 await click('#ribbon [data-c=ifc]')
 await (await picker).setFiles('examples/Casa del Lago.ifc')
 await p.waitForFunction(()=>document.querySelector('#toast').innerText.match(/Referencia IFC|Error de lectura/))
 const message=await p.locator('#toast').textContent()
 console.log(message)
 assert.match(message,/Referencia IFC/)
 await shot('ifc')
 await click('#ribbon [data-c=extProps]')
 assert.equal(await p.locator('#metaElements button').count(),91)
 assert.match(await p.locator('.metaTable').innerText(),/GABI · Categoria/)
 await shot('ifcProperties')
 await key('Escape')
 await tab('Insertar');await click('#ribbon [data-c=links]')
 assert.match(await p.locator('dialog').textContent(),/Casa del Lago.ifc/)
 await p.locator('dialog [name=link0]').check()
 await accept()
 assert.equal((await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery))).items.length,0)
 await key('Control+z')
 }
 assert.equal(errors.length,0)
} catch(e){console.error(e);await shot('ifc-error');process.exitCode=1}finally{await browser.close()}
