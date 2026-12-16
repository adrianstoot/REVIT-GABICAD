import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true})
const p=await browser.newPage({viewport:{width:1540,height:910}})
const model=process.env.GABI_MODEL||'gabi-architect:4b',offline=process.argv.includes('--offline')
const errors=[],results=[],responses=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
p.on('response',async r=>{if(r.url().endsWith('/api/ai/chat'))responses.push({request:r.request().postDataJSON(),response:await r.json()})})
p.setDefaultTimeout(15000)
await p.addInitScript(({offline,model})=>{localStorage.gabiAIConfig=JSON.stringify(offline?{provider:'auto',manualAuto:true}:{provider:'ollama',model,think:false})},{offline,model})
const root=process.env.GABI_URL||'http://127.0.0.1:48727/'
async function ask(prompt,tool,check){
 const t=Date.now(),a=responses.length
 await p.fill('#aiInput',prompt);await p.press('#aiInput','Enter')
 await p.waitForFunction(()=>{const msg=document.querySelector('#aiChat .aiBubble:last-child');return msg&&!msg.textContent.includes('Pensando y ejecutando')&&!document.querySelector('#aiSend')?.disabled},null,{timeout:85000})
 const reply=await p.locator('#aiChat .aiBubble').last().innerText()
 const calls=responses.slice(a)
 const passed=check(reply)&&(!tool||offline||calls.some(c=>c.request.model===model&&c.response.toolCalls?.some(x=>x.name===tool)))
 const row={prompt,tool,passed,ms:Date.now()-t,reply:reply.slice(0,320),model,calls:calls.map(c=>({name:c.request.plannedTool,toolCalls:c.response.toolCalls,provider:c.response.provider}))}
 results.push(row);console.log(JSON.stringify(row).slice(0,490))
 assert(passed)
}
try{
 await p.goto(root)
 await p.waitForSelector('#aiFab')
 await p.keyboard.press('Control+n')
 await p.click('#modal .primary')
 await p.click('#aiFab')
 await p.waitForSelector('#aiInput')
 await ask('Crea un toposólido en Nivel 1 con puntos [[0,0,0],[10,0,2],[10,6,2],[0,6,0],[5,3,1]]','create_toposolid',s=>s.includes('OCCT')&&s.includes('99 m³'))
 await ask('Excava en el terreno a cota 0 m dentro de [[2,1],[7,1],[7,4],[2,4]]','excavate_toposolid',s=>s.includes('13,5')&&s.includes('85,5'))
 await ask('Calcula el desmonte y el terraplén del terreno seleccionado','report_earthworks',s=>s.includes('13,5')&&s.includes('Terraplén 0'))
 await p.waitForTimeout(500)
 const m=await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery))
 const e=m.items.find(e=>e.k==='site')
 assert.equal(e.occt.trianglesTIN,4)
 assert(Math.abs(e.earthwork.cut-13.5)<1e-6&&Math.abs(e.occt.volume-85.5)<1e-6)
 await p.locator('[data-leaf="three"]').first().dblclick()
 await p.waitForTimeout(450)
 await p.screenshot({path:'output/phase13-site.png'})
 await p.click('#tabs [data-tab="Complementos"]')
 await p.locator('#ribbon [data-c="solidOC"]').first().click()
 await p.selectOption('#ftOp','grade')
 await p.check('#ftAll');await p.check('#ftReset')
 await p.fill('#ftHeight','1')
 await p.click('#ftCalc')
 await p.waitForFunction(()=>!document.querySelector('#ftCalc')?.disabled)
 const report=await p.innerText('#ftState')
 console.log(report)
 assert(report.includes('Desmonte   15')||/Desmonte\s+15 m³/.test(report))
 await p.screenshot({path:'output/phase13-grading.png'})
 await p.click('#modal .primary')
 await p.waitForTimeout(500)
 const applied=await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery).items.find(e=>e.k==='site').earthwork)
 assert(Math.abs(applied.cut-15)<1e-6&&Math.abs(applied.fill-15)<1e-6)
 assert.deepEqual(errors,[])
} catch(err){await p.screenshot({path:'output/phase13-failed.png'});throw err}
finally{
 fs.writeFileSync('output/phase13-'+(offline?'offline':'live')+'.json',JSON.stringify({results,errors,model,offline},null,2))
 await browser.close()
}
