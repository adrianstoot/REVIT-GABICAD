import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {launch} from './preview.mjs'
import {add,make,blank,validate,get,slabPieces} from './src/model.js'
import {netArea} from './src/layers.js'
import {stageFlights} from './src/multistory.js'
import {complexStairStats,buildComplexStair3D} from './src/stairs-curtain.js'
import {roofEnvelope} from './src/architectural-solids.js'
import {flightBounds} from './src/stair-layout.js'
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y)
const rect=[[0,0],[10,0],[10,6],[0,6]]
assert.throws(()=>roofEnvelope(rect,[0,0,0,0]))
assert.throws(()=>roofEnvelope(rect,[30,30,30,30],[[[9,4],[12,4],[10,5]]]))
assert.throws(()=>roofEnvelope(rect,[30,30,30,30],Array(2).fill([[2,2],[4,2],[4,4],[2,4]])))
const d=blank('Prueba · Núcleo vertical')
d.levels=[{name:'Baja',y:0},{name:'Primera',y:3.3},{name:'Segunda',y:6.25},{name:'Azotea',y:9.55}]
const floor=d.levels.map((_,l)=>add(d,make('floor',l,{a:[0,0],b:[7,6],off:-.24,h:.24})))
const root=add(d,make('stairs',0,{a:[2,2],b:[5.8,2],w:1.15,h:3.3,stairShape:'En U',stairTurn:'Derecha',stairBalusters:true,stairStringer:'Losa armada'}))
for(const l of [0,1,2])for(const x of [.2,6.8])for(const z of [.2,5.8])add(d,make('column',l,{a:[x,z],w:.4,h:d.levels[l+1].y-d.levels[l].y-.24}))
validate(d)
const blocked=structuredClone(d)
add(blocked,make('wall',2,{a:[4,0],b:[4,6]}))
const snapshot=JSON.stringify(blocked)
assert.throws(()=>stageFlights(blocked,root.id,3),/invade/)
assert.equal(JSON.stringify(blocked),snapshot)
const staged=stageFlights(d,root.id,3)
assert.equal(staged.flights.length,3)
assert.equal(staged.shafts.length,3)
staged.apply()
validate(d)
for(const l of [0,1,2,3]){
 const f=floor[l]
 near(netArea(d,f),42-(l===0?0:3.8*2.5))
 if(l)assert.equal(slabPieces(d,f).length,4)
}
for(const id of staged.flights){
 const stair=get(d,id),st=complexStairStats(stair)
 assert.equal(st.n%2,0)
 const boxes=[]
 buildComplexStair3D(stair,{w:1.15,L:3.8,h:stair.h,x:1.9,z:.575,box:(...a)=>boxes.push(a),rod:()=>{}})
 near(Math.min(...boxes.map(v=>v[0]-v[3]/2)),-1.9)
 near(Math.max(...boxes.map(v=>v[1]+v[4]/2)),stair.h)
}
await fs.writeFile('output/multistory.gbi',JSON.stringify(d))
root.w=1.20;d.levels[1].y=3.2
validate(d)
for(const h of staged.shafts)near(get(d,h).b[1]-get(d,h).a[1],2.6)
near(get(d,staged.flights[1]).h,3.05)
near(get(d,staged.flights[0]).h,3.2)
assert.throws(()=>flightBounds({...root,b:[6,5]}))
console.log('Tres alturas, seis vínculos y áreas de losa verificadas')
const roofDoc=blank('Prueba · Cubierta y hastiales')
const roof=add(roofDoc,make('roof',0,{a:[0,0],b:[10,6],h:.24,off:3,mat:'Ladrillo'}))
const wall=add(roofDoc,make('wall',0,{a:[.5,5.6],b:[9.5,5.6],h:3}))
for(const [a,b] of [[[.5,.4],[9.5,.4]],[[.5,.4],[.5,5.6]],[[9.5,.4],[9.5,5.6]]])add(roofDoc,make('wall',0,{a,b,h:3}))
add(roofDoc,make('door',0,{a:[4,5.6],t:3.5,host:wall.id,h:2.1,w:1}))
add(roofDoc,make('window',0,{a:[7,5.6],t:6.5,host:wall.id,h:1.4,w:2,off:.85}))
add(roofDoc,make('floor',0,{a:[.35,.25],b:[9.65,5.75]}))
await fs.writeFile('output/roof-lab.gbi',JSON.stringify(validate(roofDoc)))
if(process.argv.includes('--core'))process.exit(0)
const {page:p,browser,errors}=await launch()
try{
 p.setDefaultTimeout(10500)
 await p.addInitScript(()=>localStorage.gabiAIConfig=JSON.stringify({provider:'auto',manualAuto:true}))
 const load=async file=>{
  await p.goto('http://127.0.0.1:48727/')
  const picker=p.waitForEvent('filechooser')
  await p.keyboard.press('Control+o');await (await picker).setFiles('output/'+file+'.gbi')
  await p.waitForFunction(()=>document.body.innerText.includes('Prueba · '))
  await p.waitForTimeout(500)
 }
 await load('multistory')
 await p.screenshot({path:'output/flight-3d.png'})
 await load('roof-lab')
 await p.click('#infocenter [data-c=assistant]')
 const send=async (q,wanted)=>{
  await p.fill('#aiInput',q);await p.press('#aiInput','Enter')
  await p.waitForFunction(t=>document.querySelector('#aiChat .aiBubble:last-child')?.textContent.includes(t),wanted,{timeout:25000})
 }
 await send('Define la cubierta #1001 a cuatro aguas con una pendiente del 40 % y un hueco [[-1,-1],[1,-1],[1,1],[-1,1]]','13,44')
 await send('Apila el muro #1002 [[0.65,0.38,0],[2.35,0.20,0]]','m² netos')
 await p.waitForTimeout(300)
 const doc=await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery))
 validate(doc)
 const r=get(doc,roof.id),w=get(doc,wall.id)
 near(netArea(doc,r),56*Math.hypot(1,.4))
 near(netArea(doc,w),27-2.1-2*1.4)
 assert.equal(r.occt.facets.length,4)
 await send('Enlaza los muros #1002, #1003, #1004 y #1005 a la cubierta #1001','4 muros enlazados')
 await p.waitForTimeout(300)
 const linked=await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery))
 validate(linked)
 assert.equal(linked.items.filter(e=>e.occt?.recipe?.op==='abut').length,4)
 const before=get(linked,wall.id)
 near(before.occt.volume-w.occt.volume,.2*9*.4*.4)
 const bad=structuredClone(linked);get(bad,roof.id).off+=.2
 assert.throws(()=>validate(bad),/coronación/)
 await send('Define la cubierta #1001 a cuatro aguas con una pendiente del 30 %','13,44')
 await p.waitForTimeout(300)
 const after=await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery))
 validate(after)
 near(get(after,wall.id).occt.volume-w.occt.volume,.2*9*.3*.4)
 await fs.writeFile('output/roof-shaped.gbi',JSON.stringify(after))
 await p.screenshot({path:'output/roof-stack.png'})
 await p.locator('[data-leaf="p0"]').first().dblclick()
 await p.waitForTimeout(260)
 await p.screenshot({path:'output/roof-plan.png'})
 assert.deepEqual(errors,[])
 console.log('Cubierta con cuatro faldones y hueco central, muro con puerta y ventana. Áreas netas verificadas.')
}catch(e){
 console.log((await p.locator('#aiChat .aiBubble').last().innerText()).slice(-400))
 await p.screenshot({path:'output/failed-architecture.png'})
 throw e
}finally{await browser.close()}

