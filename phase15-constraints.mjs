import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {solveConstraints,referencePlanes,dimensionLocks} from './src/constraint-solver.js'
import {familyDefinition,flexDefinition} from './src/family-definition.js'
import {executeBIMTool} from './src/ai-agent.js'
import {blank,validate} from './src/model.js'
import {launch} from './preview.mjs'
const eq=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b)
for(let n=3;n<=30;n++){
 const p=Array.from({length:n},(_,i)=>({id:'p'+i,axis:'x',pos:i===n-1?3:i===0?-3:Math.sin(i),pinned:i===0||i===n-1}))
 const locks=[{id:'eq',kind:'EQ',planes:p.map(x=>x.id)}]
 const result=solveConstraints(p,locks)
 assert(result.converged)
 assert.equal(result.dof,0)
 result.planes.forEach((v,i)=>eq(v.pos,-3+6*i/(n-1)))
 const conflict=solveConstraints(p,[...locks,{id:'wrong',kind:'DIM',planeA:'p0',planeB:'p1',value:8}])
 assert(!conflict.converged&&conflict.conflicts.includes('wrong'))
 assert(solveConstraints(p,[...locks,{id:'ignored',locked:false,kind:'DIM',planeA:'p0',planeB:'p1',value:8}]).converged)
}
assert.throws(()=>solveConstraints(referencePlanes(),dimensionLocks(),{}))
assert.throws(()=>solveConstraints(referencePlanes(),[{kind:'DIM',planeA:'refBase',planeB:'refLeft',value:1}]),/paralelos/)
assert.throws(()=>solveConstraints(referencePlanes(),[{kind:'EQ',planes:['refBase','refTop','wrong']}]),/inválida/)
const args={op:'create',type:'Equipo prueba',category:'Equipo mecánico',point:[2,4],params:{W:'120 cm',H:'0.8',D:'0.9'},parts:[['refRight-refLeft','D','H','refCenterLR','0','0','Acero']],connectors:[{domain:'Fontanería',expressions:{x:'refRight',y:'refTop/2',z:'0',flow:'W*10',diameter:'D/12'}}]}
const D=validate(blank('Laboratorio')),S={ids:[],level:1,view:'three'}
const ctx={D,S,choose:ids=>S.ids=ids,transact:fn=>{fn();validate(D);return true}}
let row=await executeBIMTool('edit_parametric_family',args,ctx)
assert(row.ok,row.error);assert.equal(row.tests.length,9)
const e=D.items.at(-1)
eq(e.solids[0].w,1.2);eq(e.connectors[0].x,.6);eq(e.connectors[0].diameter,.075)
e.off=.15
row=await executeBIMTool('edit_parametric_family',{op:'edit',type:args.type,params:{W:'1650 mm'}},ctx)
assert(row.ok,row.error);eq(e.solids[0].w,1.65);eq(e.connectors[0].x,.825);eq(e.off,.15)
const before=JSON.stringify(D)
row=await executeBIMTool('inspect_family_and_flex',{},ctx)
assert(row.ok,row.error);assert.equal(row.tests.length,9);assert.equal(JSON.stringify(D),before)
const bad=await executeBIMTool('edit_parametric_family',{op:'edit',type:args.type,params:{W:'-1'}},ctx)
assert(!bad.ok);assert.equal(JSON.stringify(D),before)
console.log('28 cadenas EQ, candados, conflictos y edición de familia OK')
const {page:p,browser,errors}=await launch()
p.setDefaultTimeout(7500)
try{
 await p.keyboard.press('Control+n');await p.click('#modal .primary')
 await p.click('[data-tab=Insertar]');await p.click('#ribbon [data-c=family]')
 await p.click('#addConnPipe');await p.click('#famRules')
 await p.fill('[data-set=connectors] [data-key=x]','refLeft')
 await p.fill('[data-set=connectors] [data-key=y]','refTop/2')
 await p.selectOption('[data-set=planes][data-i="1"] [data-key=strength]','Weak')
 await p.check('[data-set=planes][data-i="1"] [data-key=pinned]')
 await p.fill('[data-set=planes][data-i="1"] [data-key=pos]','-1.6')
 assert(await p.isDisabled('#saveRefs'))
 await p.uncheck('[data-set=planes][data-i="1"] [data-key=pinned]')
 assert(!await p.isDisabled('#saveRefs'))
 await p.screenshot({path:'output/family-locks.png'})
 await p.click('#saveRefs')
 await p.fill('[data-param=W]','2.3 m')
 await p.waitForFunction(()=>document.querySelector('#validation').textContent.includes('2,30'))
 await p.click('[data-fcam=front]');await p.click('[data-fcam=plan]');await p.click('[data-fcam="3d"]')
 await p.screenshot({path:'output/family-flex.png'})
 const dl=p.waitForEvent('download')
 await p.click('#famGBF')
 await (await dl).saveAs('output/roundtrip.gbf')
 const f=familyDefinition(JSON.parse(await fs.readFile('output/roundtrip.gbf','utf8')))
 eq(f.connectors[0].x,-1.15);eq(f.connectors[0].y,.39)
 assert.equal(f.refPlanes[1].strength,'Weak')
 assert(flexDefinition(f).every(s=>s.residual<1e-8))
 await p.keyboard.press('Escape')
 await p.click('[data-tab=Insertar]')
 const picker=p.waitForEvent('filechooser')
 await p.click('#ribbon [data-c=load]');await (await picker).setFiles('output/roundtrip.gbf')
 await p.waitForFunction(()=>JSON.parse(localStorage.gabiRecovery||'{}').families?.length)
 const lib=await p.evaluate(()=>JSON.parse(localStorage.gabiRecovery).families[0])
 eq(lib.connectors[0].x,-1.15);assert.equal(lib.constraints.length,5);assert.equal(lib.refPlanes[1].strength,'Weak')
 assert.deepEqual(errors,[])
 console.log('GBF y referencias paramétricas reabiertas OK')
}catch(err){await p.screenshot({path:'output/failed-refs.png'});throw err}
finally{await browser.close()}
