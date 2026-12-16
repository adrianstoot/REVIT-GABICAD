import {launch} from './preview.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const {page:p,browser,shot,errors}=await launch()
p.setDefaultTimeout(7500)
const click=s=>p.locator(s).first().click(),key=k=>p.keyboard.press(k)
const compare=async()=>{
 await click('[data-tab=Colaborar]')
 if(!await p.locator('#ribbon [data-c=coordChange]').count())await click('button.fold:has-text("Coordinar")')
 await click('[data-c=coordChange]:visible')
}
try{
 const url=process.env.GABI_RECOVERED||pathToFileURL(process.cwd()+'/recuperados/GABI-recuperado.html').href
 await p.goto(url)
 await p.waitForSelector('#tabs [data-tab]')
 await shot('recovered')
 await compare()
 await p.waitForSelector('[data-renderid]')
 assert.equal(await p.locator('[data-renderid]').count(),2)
 await shot('changes')
 await p.locator('#baseline').selectOption({index:1})
 await p.waitForSelector('[data-renderid="1217"]')
 assert.equal(await p.locator('[data-renderid]').count(),5)
 await shot('compare-216')
 await p.locator('[data-state=added]').uncheck()
 assert.equal(await p.locator('[data-renderid]').count(),0)
 await p.locator('[data-state=added]').check()
 await click('#showChanges')
 assert.equal(await p.locator('#plan [data-id="1221"]').count(),1)
 await shot('selected-walls')
 await key('Escape')
 const test=JSON.parse(await fs.readFile('recuperados/Recovery-3b3a257b06.gbi','utf8'))
 test.items.at(-2).notes='Test'
 test.items.at(-1).id=++test.seq
 await compare()
 await p.locator('#baselineFile').setInputFiles({name:'demo.gbi',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(test))})
 await p.waitForSelector('[data-renderid="-221"]')
 assert.equal(await p.locator('[data-renderid]').count(),3)
 await shot('changes-test')
 await key('Escape')
 await p.goto(url+'#219')
 await p.reload()
 await compare()
 await p.waitForSelector('[data-renderid="-221"]')
 assert.equal(await p.locator('[data-renderid]').count(),2)
 assert.equal(errors.length,0)
 console.log('Revisiones 216, 219 y 221. Altas, modificaciones, bajas y selección verificadas.')
}catch(e){console.error(errors,e);await shot('failedChanges');process.exitCode=1}finally{await browser.close()}
