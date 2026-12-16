import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {launch} from './preview.mjs'
import {demo,blank,add,make,validate} from './src/model.js'
import {generateSet,setRequest} from './src/executive-set.js'
import {issuedPlan,paperTable} from './src/paper-marks.js'
import {sheetKeys,papers} from './src/sheet-data.js'
import {denominator} from './src/pen-table.js'
import {buildBatchSheetSetPDF14} from './src/docs-executive.js'
const d=blank('Comprobación de tablas')
validate(d)
assert.throws(()=>generateSet(d),/no tiene plantas/)
for(let i=0;i<94;i++)add(d,make('wall',0,{a:[i*.5,0],b:[i*.5,2],type:'Tipo '+(i+1),h:3,w:.205}))
validate(d)
const old=JSON.stringify(d)
assert.throws(()=>generateSet(d,{paper:'A4',planScale:10}),/no cabe/)
const result=generateSet(d,{paper:'A2'})
assert.equal(JSON.stringify(d),old)
Object.assign(d.views,result.views)
d.seq=result.seq
validate(d)
const tables=Object.keys(result.views).filter(k=>result.views[k].paperRows)
assert.equal(tables.length,2)
assert.deepEqual(tables.map(k=>paperTable(d,k)).map(t=>[t.start,t.end,t.last]),[[0,47,false],[47,94,true]])
d.views[tables[0]].schedule.condField='length'
d.views[tables[0]].schedule.condThreshold=1
assert.equal(paperTable(d,tables[0]).marks.filter(e=>e.fill==='#ffe3df').length,47)
const pages=result.sheets.filter(k=>tables.includes(d.views[k].layout.ports[0].view))
await fs.writeFile('output/tablas.pdf',buildBatchSheetSetPDF14(d,pages).pdf,'ascii')
const doc=demo()
validate(doc)
const before=JSON.stringify(doc)
const prompt='Organiza todos los planos ejecutivos de este proyecto en A2, con plantas a 1:50, secciones a 1:100 y detalles a 1:20. Exporta el PDF.'
const req=setRequest(prompt)
assert.deepEqual(req.args,{exportPdf:true,paper:'A2',planScale:50,sectionScale:100,detailScale:20})
const set=generateSet(doc,req.args)
assert.equal(JSON.stringify(doc),before)
const original=sheetKeys(doc)
Object.assign(doc.views,set.views)
doc.seq=set.seq;validate(doc)
assert.equal(sheetKeys(doc).length,set.sheets.length+original.length)
assert.equal(set.plans,3)
assert.equal(set.services,2)
assert(set.details>=3)
assert.equal(set.rows,49)
assert.equal(Object.values(set.views).filter(v=>v.base==='section').length,2)
assert.equal(Object.values(set.views).filter(v=>v.base==='north').length,1)
for(const [i,r] of set.areas.entries()){
 const [w,h]=papers.A2
 assert(r.x>12&&r.y>12&&r.x+r.w<w-12&&r.y+r.h<h-55,JSON.stringify(r))
 for(const o of set.areas.slice(i+1))if(r.sheet===o.sheet)assert(r.x+r.w<o.x||o.x+o.w<r.x||r.y+r.h<o.y||o.y+o.h<r.y)
}
const plan=set.areas[0].view,view=doc.views[plan],marks=()=>issuedPlan(doc,plan,denominator(view.scale)).marks.map(m=>m.t)
assert(marks().includes('16,00 m'))
const e=doc.items.find(e=>e.k==='door'&&e.l===0)
e.mark='PUESTO'
assert(marks().includes('PUESTO'))
const det=Object.keys(set.views).find(k=>set.views[k].issue?.focus===e.id)
assert(det)
e.w=.88
assert(issuedPlan(doc,det,20).marks.some(m=>m.t==='0,88 m'))
await fs.writeFile('output/ejecutivo-prueba.pdf',set.pdf,'ascii')
await fs.writeFile('output/ejecutivo.gbi',JSON.stringify(doc))
if(!process.argv.includes('--kernel')){
 const {page:p,browser,errors}=await launch()
 try{
  p.setDefaultTimeout(25000)
  await p.addInitScript(()=>localStorage.gabiAIConfig=JSON.stringify({provider:'auto',manualAuto:true}))
  await p.goto('http://127.0.0.1:48727/')
  const picker=p.waitForEvent('filechooser')
  await p.keyboard.press('Control+o');await (await picker).setFiles({name:'Modelo.gbi',mimeType:'application/json',buffer:Buffer.from(before)})
  await p.waitForFunction(t=>document.body.innerText.includes(t),doc.name)
  await p.click('#infocenter [data-c=assistant]')
  const down=p.waitForEvent('download')
  await p.fill('#aiInput',prompt)
  await p.press('#aiInput','Enter')
  const download=await down
  await download.saveAs('output/ejecutivo-ui.pdf')
  await p.waitForSelector('#special [data-port]')
  await p.waitForFunction(()=>document.querySelector('#aiChat .aiBubble:last-child')?.textContent.includes('PDF vectorial'))
  await p.screenshot({path:'output/ejecutivo-ui.png'})
  assert.deepEqual(errors,[])
 }catch(err){
  console.log(errors,(await p.locator('#aiChat,#toast').allTextContents()).join(' ').slice(-700))
  throw err
 }finally{await browser.close()}
}
execFileSync('.venv/Scripts/python.exe',['-X','utf8','cad/check_set.py',String(set.sheets.length),process.argv.includes('--kernel')?'prueba':'ui'],{stdio:'inherit'})
console.log('Juego ejecutivo · '+set.sheets.length+' hojas, '+set.areas.length+' vistas, cotas de modelo y tablas de 94 tipos.')

