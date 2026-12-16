import assert from 'node:assert/strict'
import {runAgentLoop} from './src/ai-agent.js'
import {projectReport,syncProjectLinks,updateZoneAnchors} from './src/ai-project.js'
import {validate,blank} from './src/model.js'
import {inventory,bc3,projectData} from './src/delivery.js'
import {connections} from './src/services.js'
import {deliveryBook} from './src/metadata-engine.js'
import {unzipSync,strFromU8} from 'fflate'
import fs from 'node:fs'
let d=validate(blank()),commits=0
const ctx={getDoc:()=>d,resetDoc:x=>{d=x;commits++},S:{level:0,tab:'Vista',view:'p0',ids:[]},switchView:v=>ctx.S.view=v,transact:fn=>{fn();commits++;return true}}
const send=prompt=>runAgentLoop({ctx,prompt,config:{provider:'auto'}})
for(const kind of ['un edificio de 16×12 m y tres plantas','una EDAR de 3 decantadores y 2 reactores','una nave de 32x18 m','una presa de arco con 52 m de coronación','una estación con 3 andenes']){
 const before=commits,r=await send('Crea un proyecto nuevo de '+kind+' completo con MEP y presupuesto')
 console.log(kind,r.reply.slice(0,193))
 assert.ok(r.ok,r.reply);assert.equal(commits,before+1)
 const report=projectReport(d)
 assert.ok(report.lines>0&&report.subtotal>0&&report.sheets.length)
 assert.equal(report.unique,report.elements)
 assert.equal(report.linked,report.elements)
 assert.ok(d.sharedParams.length>=7)
 for(const row of inventory(d))for(const l of row.lines){
  const e=d.items.find(e=>e.id===l.id);assert.ok(e.costKeys.includes(row.key));assert.ok(projectData(d,e).parameters.some(p=>p.name==='GABI · Medición'&&p.value===l.qty))
 }
 assert.ok(bc3(d).length>100)
 assert.ok(strFromU8(unzipSync(deliveryBook(d))['xl/worksheets/sheet4.xml']).includes('<row'))
 fs.writeFileSync('output/project-'+report.kind+'.gbi',JSON.stringify(d))
 if(report.kind==='edar'){
  assert.equal(d.items.filter(e=>e.curve&&e.type.includes('decantador')).length,6)
  assert.ok(d.items.some(e=>e.system==='Saneamiento'))
 }
 if(report.kind==='edificio'){
  assert.equal(d.levels.length,4)
  assert.deepEqual(report.sheets,['B101','B102','B103'])
  assert.ok(Object.values(d.views).filter(v=>v.base==='sheet').every(v=>v.layout.ports.length===4))
  assert.equal(report.circuits,6);assert.equal(report.networks,18);assert.equal(report.openEnds,0)
  assert.equal(report.unassigned,0)
  assert.equal(d.bimControl.spec.widthM,16);assert.equal(d.bimControl.spec.depthM,12)
  const prior=structuredClone(d)
  const z=d.items.find(e=>e.k==='room'),duct=d.items.find(e=>e.k==='duct'&&e.zoneAnchor.id===z.id)
  const id=projectData(d,duct).guid,old=duct.b[0]
  z.b[0]-=1
  updateZoneAnchors(d,prior);validate(d);syncProjectLinks(d)
  assert.equal(projectData(d,duct).guid,id);assert.notEqual(duct.b[0],old)
  assert.equal(connections(d).unconnected.length,0)
  assert.ok(projectReport(d).subtotal<report.subtotal)
  const floor=d.items.find(e=>e.k==='floor'),key=floor.costKeys[0]
  d.prices[key]=23.75;d.priceSources={[key]:{file:'externo.bc3',code:'QA'}}
  const saved=JSON.parse(JSON.stringify(d))
  const coord=await send('Coordina este modelo completo con MEP y presupuesto')
  assert.ok(coord.ok,coord.reply);assert.equal(d.items.length,saved.items.length);assert.equal(d.prices[key],23.75)
  const after=projectReport(d)
  assert.deepEqual(after.sheets,report.sheets);assert.equal(after.networks,report.networks)
  assert.equal(d.parameters.length,saved.parameters.length)
  assert.equal(d.items.find(e=>e.id===floor.id).values[d.bimControl.bindings[4]],23.75)
  const pipe=d.items.find(e=>e.k==='pipe')
  d.items=d.items.filter(e=>e.id!==pipe.id);validate(d);syncProjectLinks(d)
  const check=await send('Revisa las mediciones vinculadas')
  assert.equal(check.trace[0].result.openEnds,2);assert.ok(check.trace[0].result.subtotal<after.subtotal)
 }
}
for(const bad of ['Crea un proyecto nuevo de edificio completo de 90x8 m','Crea un proyecto nuevo de edificio de 11 plantas completo con MEP y presupuesto','Haz un proyecto BIM completo de un túnel nuevo','Diseña un edificio completo']){
 const before=structuredClone(d),n=commits
 const r=await send(bad);assert.ok(!r.ok,bad);assert.equal(commits,n);assert.deepEqual(d,before)
}
console.log('Coordinación verificada.')

