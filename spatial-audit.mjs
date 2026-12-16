// Geometric tests, not OCR or user prompt tests. No browser or user session.
import {make,add,validate,blank} from './src/model.js'
import {spatialSolve,stairPolygon,wallClearance} from './src/ai-spatial.js'
import {measuredDraft,elevationIntent} from './src/ai-elevation.js'
import {connections} from './src/services.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const report={seed:314159,cases:{},failures:[],total:0,passed:0}
let seed=report.seed
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function check(group,i,test){
 const row=report.cases[group]??={tested:0,passed:0}
 row.tested++;report.total++
 try{test();row.passed++;report.passed++}catch(e){if(report.failures.length<20)report.failures.push({group,i,error:e.message.slice(0,130)})}
}
const init=()=>({...blank('Espacio de prueba'),survey:{network:{}}})
const wall=(d,a,b)=>add(d,make('wall',0,{a,b,w:.18,h:3}))
const area=poly=>Math.abs(poly.reduce((n,[x,y],j)=>n+x*poly[(j+1)%poly.length][1]-y*poly[(j+1)%poly.length][0],0))/2
for(let i=0;i<60;i++){
 const w=9+random()*11,h=7+random()*9,x=w*(.3+random()*.23),y=h*(.26+random()*.3)
 const t=(i%2?0:random()*Math.PI*2),c=Math.cos(t),s=Math.sin(t),move=([a,b])=>[a*c-b*s+8,a*s+b*c-4]
 for(const [key,shape] of Object.entries({
  rectangular:[[0,0],[w,0],[w,h],[0,h]],
  L:[[0,0],[w,0],[w,y],[x,y],[x,h],[0,h]],
  U:[[0,0],[w,0],[w,h],[w*.73,h],[w*.73,y],[x,y],[x,h],[0,h]],
  chaflan:[[0,0],[w,0],[w,h],[x,h],[0,y]],
  trapecio:[[x,0],[w,0],[w-.5,h],[0,h]],
  escalonada:[[0,0],[x,0],[x,y*.55],[w,y*.55],[w,h],[x*.5,h],[x*.5,y],[0,y]]
 })){
  check(key,i,()=>{
   const p=shape.map(move),d=init()
   for(let j=0;j<p.length;j++){
    const a=p[j],b=p[(j+1)%p.length],L=Math.hypot(a[0]-b[0],a[1]-b[1])
    const offset=random()*.04/L
    wall(d,a.map((v,k)=>v+(b[k]-v)*offset),b.slice())
   }
   const result=spatialSolve(d),floor=d.items.find(e=>e.k==='floor')
   assert.ok(floor&&result.exterior.source==='ciclo de muros','Sin bucle cerrado')
   assert.ok(Math.abs(area(floor.poly)-area(shape))<.035,'Superficie incorrecta')
  })
 }
 check('escalera',i,()=>{
  const d=init()
  const z=random()*.14
  wall(d,[0,0],[w,0]);wall(d,[w,0],[w,h]);wall(d,[w,h],[0,h]);wall(d,[0,h],[0,0])
  add(d,make('stairs',0,{a:[1,.5+z],b:[4.4,.5+z],w:1,h:3,stairShape:'En U'}))
  spatialSolve(d)
  const e=d.items.find(e=>e.k==='stairs')
  assert.ok(e&&e.fitFlight)
  for(const a of d.items.filter(e=>e.k==='wall'))assert.ok(wallClearance(stairPolygon(e),a)>=.035)
 })
 check('escalera imposible',i,()=>{
  const d=init()
  wall(d,[2,0],[2,h])
  add(d,make('stairs',0,{a:[1,1],b:[4+random(),1],w:1,h:3,stairShape:'En U'}))
  assert.equal(spatialSolve(d).held.length,1)
  assert.ok(!d.items.some(e=>e.k==='stairs'))
 })
 check('cota y colisión',i,()=>{
  const d=init()
  wall(d,[2,0],[2,h])
  add(d,make('detail',0,{a:[0,1],b:[4+random(),1],proposedKind:'pipe',w:.09,h:.09,surveyColour:'red'}))
  validate(d)
  const before=JSON.stringify(d)
  const intent=elevationIntent('coloca la red roja a cota de eje '+(random()+1).toFixed(2)+' m dn 90')
  assert.throws(()=>measuredDraft(d,intent.args),/Interfiere/)
  assert.equal(JSON.stringify(d),before)
  assert.ok(elevationIntent('situa la red roja en el proyecto').error)
  const {d:placed}=measuredDraft(d,{...intent.args,axis:3.5})
  assert.equal(connections(placed).unconnected.length,2)
  assert.equal(placed.items[1].off+placed.items[1].h/2,3.5)
 })
}
console.log(report.passed,report.total,report.cases,report.failures.slice(0,3))
fs.writeFileSync('output/spatial-audit.json',JSON.stringify(report,null,2))
if(report.failures.length)process.exitCode=1
