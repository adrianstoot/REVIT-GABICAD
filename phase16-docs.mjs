import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {hlrScene} from './src/vector-hlr.js'
import {drawingProjection,paperDiagram} from './src/paper-projection.js'
import {buildBatchSheetSetPDF14} from './src/docs-executive.js'
import {r2018} from './src/cad2018.js'
import {readDXF,toDXF} from './src/exchange.js'
import {newLayout,port} from './src/sheet-data.js'
import {blank,make,add,validate} from './src/model.js'
import {linePens} from './src/pen-table.js'
import {launch} from './preview.mjs'
import cad from './engine.cjs'
const near=(a,b)=>assert(Math.abs(a-b)<.00001,a+' != '+b)
function rect(h,id,x,x1,y,y1,z){
 h.mesh({id},[[x,y,z],[x1,y,z],[x1,y1,z],[x,y1,z]],[0,1,2,0,2,3])
}
const h=hlrScene(12)
rect(h,1,-1,1,-1,1,2)
rect(h,2,-2,2,-.5,.5,5)
rect(h,3,-.25,.25,-.25,.25,7)
rect(h,4,0,2,2,5,14)
rect(h,5,0,2,2,5,-2)
const edges=h.visible()
assert.equal(edges.filter(e=>e.id===1).length,4)
assert.equal(edges.filter(e=>e.id===2).length,6)
assert.equal(edges.filter(e=>e.id>=3).length,0)
for(const e of edges.filter(e=>e.id===2))assert(e.a[0]*e.b[0]>0&&Math.abs(e.a[0])>=.9999&&Math.abs(e.b[0])>=.9999)
const diag=hlrScene(10)
diag.mesh({id:1},[[0,-2,1],[4,-2,5],[4,2,5],[0,2,1]],[0,1,2,0,2,3])
rect(diag,2,0,4,-.5,.5,3)
const inside=diag.visible().filter(e=>e.id===2&&Math.abs(e.a[0]-e.b[0])>.1)
assert.equal(inside.length,2)
for(const e of inside)near(Math.min(e.a[0],e.b[0]),2)
const d=blank('Documentación · Ático')
d.levels=[{name:'Baja',y:0},{name:'Primera',y:3}]
const addItem=(k,a,b,opts={})=>add(d,make(k,0,{a,...b&&{b},...opts}))
for(const [a,b] of [[[0,0],[10,0]],[[0,6],[10,6]],[[0,0],[0,6]],[[10,0],[10,6]]])addItem('wall',a,b,{w:.25,h:3})
addItem('door',[3,6],null,{host:d.items[1].id,t:3,rot:0,w:1,h:2.1})
addItem('window',[7,6],null,{host:d.items[1].id,t:7,rot:0,w:2,h:1.4,off:.85})
addItem('floor',[0,0],[10,6],{h:.25,off:-.25})
addItem('column',[5,3],null,{w:.35,h:3})
addItem('grid',[-1,-1],[-1,7],{label:'Eje número 1'})
addItem('dim',[0,7],[10,7])
const labels=['Planta técnica','Fachada sur','Sección A–A','Axonometría']
for(const [i,v] of ['p0','south','section','three'].entries()){
 const key='view'+i
 d.views[key]={base:v,scale:'1 : 50',name:labels[i],...v==='section'&&{cutA:[-1,3],cutB:[11,3],farClip:8}}
 const layout=newLayout('A10'+(i+1),labels[i]);layout.paper=i===3?'A2':'A3'
 layout.ports.push(port(key,i===3?297:210,i===3?165:111,1))
 d.views[i?'sh'+i:'sheet']={base:'sheet',layout}
}
validate(d)
d.scaleWeights={50:linePens(d,50).map(n=>n*.95),100:linePens(d,100)}
near(linePens(d,'1 : 45')[0],.076)
const f=drawingProjection(d,'view1')
assert(f.slice.visibleEdges.length>12)
// No vertical seam above the door or below the sill in the host wall.
assert(!f.slice.visibleEdges.some(e=>e.id===d.items[1].id&&Math.abs(e.a[0]-e.b[0])<1e-5&&e.a[0]>.2&&e.a[0]<9.8))
const beforeEdgeCount=f.slice.visibleEdges.length
d.items[7].a[0]=-3
assert.notEqual(drawingProjection(d,'view1').slice.visibleEdges.length,beforeEdgeCount)
d.items[7].a[0]=5
assert(!f.slice.visibleEdges.some(e=>e.id===d.items[7].id))
const cut=drawingProjection(d,'view2')
assert(cut.slice.cutSolids.length>=4)
assert(paperDiagram(d,'view2',{}).svg.includes('hlr-sheet'))
const pdf=buildBatchSheetSetPDF14(d)
assert.equal(pdf.pageCount,4)
await fs.writeFile('output/cad-test.gbi',JSON.stringify(d))
await fs.writeFile('output/Documentos.pdf',pdf.pdf,'ascii')
for(const [units,standard] of [['Milímetros','ISO 13567'],['Centímetros','AIA'],['Metros','AIA']]){
 const data=r2018(toDXF(d,0),{standard,units})
 const dwg=await cad({op:'cad',action:'dwg',data})
 assert(dwg.ok,dwg.error)
 const raw=Buffer.from(dwg.data,'base64')
 assert.equal(raw.subarray(0,6).toString(),'AC1032')
 const read=await cad({op:'cad',action:'read',data:dwg.data})
 assert.deepEqual(read.stats,dwg.stats)
 assert(read.stats.TEXT&&read.stats.LINE&&read.stats.ARC&&read.stats.CIRCLE&&read.stats.LWPOLYLINE)
 const ents=readDXF(read.data,0)
 assert(ents.find(e=>e.label==='Eje número 1'))
 assert(ents.some(e=>e.mark===(standard==='AIA'?'A-WALL':'A-WALL--E-')))
 const check=ents.find(e=>e.cadKind==='ARC')
 near(check.cadArc.r,1)
 for(const [suffix,bytes] of [['dxf',data],['dwg',raw],['retorno.dxf',read.data]])await fs.writeFile('output/'+units+'.'+suffix,bytes)
}
assert(!(await cad({op:'cad',action:'read',data:Buffer.alloc(64).toString('base64')})).ok)
execFileSync('.venv/Scripts/python.exe',['-X','utf8','cad/verify.py'],{stdio:'inherit'})
if(!process.argv.includes('--kernel')){
 const {page:p,browser,errors}=await launch()
 try{
  p.setDefaultTimeout(14000)
  await p.addInitScript(()=>localStorage.gabiAIConfig=JSON.stringify({provider:'auto',manualAuto:true}))
  await p.goto('http://127.0.0.1:48727/')
  const picker=p.waitForEvent('filechooser')
  await p.keyboard.press('Control+o');await (await picker).setFiles('output/cad-test.gbi')
  await p.waitForFunction(()=>document.body.innerText.includes('Documentación · Ático'))
  await p.click('#infocenter [data-c=assistant]')
  const down=p.waitForEvent('download')
  await p.fill('#aiInput','Exporta el plano a DWG R2018')
  await p.press('#aiInput','Enter')
  const download=await down
  assert(download.suggestedFilename().endsWith('.dwg'))
  await download.saveAs('output/Agente.dwg')
  const bytes=await fs.readFile('output/Agente.dwg')
  assert.equal(bytes.subarray(0,6).toString(),'AC1032')
  await p.screenshot({path:'output/cad-agent.png'})
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
console.log('Ocultación parcial y total, plano oblicuo, corte, escalas, DXF/DWG R2018 y PDF con marcadores correctos.')
