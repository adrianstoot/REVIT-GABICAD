import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const b=await chromium.launch({channel:'msedge',headless:!process.argv.includes('--visible'),args:['--window-size=1800,1020']})
const p=await b.newPage({viewport:{width:1760,height:954},acceptDownloads:true})
const dir='output/plano-real/'
fs.mkdirSync(dir,{recursive:true})
const variant=process.argv[2]||'original'
const errors=[],trace=[]
const src=fs.readFileSync('../../plano.JPG').toString('base64')
p.on('pageerror',e=>errors.push(e.message))
p.on('request',r=>{
 if(r.url().endsWith('/api/ai/chat')){
  const q=r.postDataJSON(),m=q.messages[0]
  if(!m.images?.length)return
  assert.equal(q.systemPrompt,undefined);assert.equal(q.messages.length,1);assert.equal(q.session,undefined);assert.equal(m.images.length,1);assert.ok(m.images[0].endsWith(src))
  assert.doesNotMatch(m.text,/\d/)
  trace.push({sent:m.text,tools:q.tools.map(t=>t.name)})
 }
})
p.on('response',async r=>{if(r.url().endsWith('/api/ai/chat'))trace.push({response:await r.json()})})
const shot=name=>p.screenshot({path:dir+variant+'-'+name+'.png'})
const save=async()=>{
 const dl=p.waitForEvent('download',{timeout:14000})
 await p.keyboard.press('Control+s')
 const file=await dl
 await file.saveAs(dir+variant+'.gbi')
}
try{
 await p.addInitScript(()=>{delete window.showSaveFilePicker})
 await p.goto('http://127.0.0.1:48727/?agent=1')
 await p.waitForSelector('#aiInput')
 await p.setInputFiles('#aiFileInp','../../plano.JPG')
 await p.waitForSelector('.aiAttachItem')
 await p.fill('#aiInput','Recréalo todo en un proyecto BIM nuevo y levántalo.')
 await p.press('#aiInput','Enter')
 await p.waitForFunction(()=>{const el=document.querySelector('#aiChat .aiBubble:last-child');return el&&!el.textContent.includes('Pensando')&&el.classList.contains('ai')},null,{timeout:120000})
 const response=await p.innerText('#aiChat .aiBubble:last-child')
 console.log(trace,errors,response.slice(-550))
 fs.writeFileSync(dir+variant+'.json',JSON.stringify({trace,response,errors},null,2))
 await p.waitForTimeout(650)
 await shot('agente')
 assert.ok(response.includes('lift_model'),response.slice(-260))
 if(response.includes('lift_model')){
  await p.click('#aiCloseBtn');await p.waitForTimeout(240)
  await p.click('#views [data-view="three"]');await p.waitForTimeout(450);await shot('volumen')
  await p.dblclick('[data-leaf="p0"]');await p.waitForTimeout(400);await shot('planta')
  await save()
  const say=async text=>{
   if(!await p.isVisible('#aiInput'))await p.click('[data-c="assistant"]:visible',{timeout:3500})
   const n=await p.locator('#aiChat .aiBubble').count()
   await p.fill('#aiInput',text)
   await p.press('#aiInput','Enter')
   await p.waitForFunction(n=>{const el=document.querySelectorAll('#aiChat .aiBubble');return el.length>n&&!el[el.length-1].textContent.includes('Pensando')&&el[el.length-1].classList.contains('ai')},n,{timeout:60000})
   const answer=await p.innerText('#aiChat .aiBubble:last-child')
   fs.appendFileSync(dir+variant+'-acciones.txt',text+'\n'+answer+'\n')
   console.log(answer.slice(-640))
   return answer
  }
  if(process.argv.includes('--coordinar')){
   await say('Coordina este modelo completo con MEP, planos y presupuesto.')
   const file=p.waitForEvent('download',{timeout:16000}).catch(()=>null)
   const result=await say('Exporta la ficha de elementos y parámetros del proyecto a Excel.')
   if(result.includes('Excel generado'))await (await file)?.saveAs(dir+variant+'.xlsx')
   await save()
  }
  await say('Aísla solo las instalaciones y muéstrame sus uniones y conexiones en tres dimensiones.')
  await p.click('#aiCloseBtn');await p.waitForTimeout(650);await shot('redes')
  assert.deepEqual(errors,[])
 }
}finally{await b.close()}

