import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {add,make,blank,validate,get,dist} from './src/model.js'
import {connections,portLevel} from './src/services.js'
import {routeBetween,auditRoutes,sizeConnected,routeRequest} from './src/mep-route.js'
import {familyDefinition} from './src/family-definition.js'
import {runAgentLoop} from './src/ai-agent.js'
import {launch} from './preview.mjs'
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y)
const scenarios=[]
function test(label,fn){fn();scenarios.push(label)}
const put=(d,k,a,y,h,opt={})=>add(d,make(k,0,{a,off:y-h/2,h,...opt}))
const field=(spec={})=>{
 const d=blank('Prueba · '+(spec.system||'Enrutado de tuberías'))
 const {type='fitting',axis=2.45,drop=0,system='Agua fría',w=.10,w2=w,end=[9,0]}=spec
 const start=put(d,type,[0,0],axis,.2,{system,portWidth:w,portHeight:w})
 const finish=put(d,type,end,axis-drop,.2,{system,portWidth:w2,portHeight:w2})
 return {d,start,finish,args:{startId:start.id,endId:finish.id}}
}
const reject=(state,pat)=>{
 const snap=JSON.stringify(state.d)
 assert.throws(()=>routeBetween(state.d,state.args),pat)
 assert.equal(JSON.stringify(state.d),snap)
}
const route=({d,args})=>{
 const r=routeBetween(d,args)
 assert.equal(r.unconnected,0)
 const c=connections(validate(d))
 assert.equal(c.unconnected.length,0)
 assert.equal(c.nets.length,1)
 for(const id of r.ids)assert(c.edges.get(id).size>=2,'tramo sin dos vecinos')
 assert.equal(auditRoutes(d).clashes,0)
 return r
}
for(const [i,level] of [1.4,1.9,2.1,2.45,2.9].entries())for(const w of [.06,.12,.20]){
 test('gálibo '+level+' '+w,()=>{
  const ex=field({axis:level,w}),x=2+i,z=.8+i*.25
  ex.args.clearance=.06
  add(ex.d,make('wall',0,{a:[x,-z],b:[x,z+.45],h:3.3,w:.2}))
  const result=route(ex)
  assert.equal(result.elbows,2)
  assert(result.path[1][1]<=-z-.1-.06-w/2)
  assert(result.length>9+2*z)
  for(const id of result.ids)near(portLevel(ex.d,get(ex.d,id)),level)
 })
}
test('evita escalera',()=>{
 const s=field()
 add(s.d,make('stairs',0,{a:[4,-1],b:[4,3.8],w:1.15,stairShape:'En U'}))
 const r=route(s)
 assert.equal(r.elbows,2)
 assert(r.path[1][1]<-1.09)
})
test('salta bajo la viga',()=>{
 const s=field({axis:1.8})
 add(s.d,make('beam',0,{a:[4,-2],b:[4,2],h:.3,off:2.5}))
 near(route(s).length,9)
})
test('no invade viga alta',()=>{
 const s=field({axis:2.55})
 add(s.d,make('beam',0,{a:[4,-2],b:[4,2],h:.3,off:2.5}))
 assert(route(s).length>13)
})
test('barrera continua',()=>{
 const s=field()
 add(s.d,make('wall',0,{a:[4,-16],b:[4,16]}))
 reject(s,/Sin ruta/)
})
test('pendiente y batea',()=>{
 const s=field({system:'Saneamiento',axis:-.4,drop:.3,end:[8,2],w:.16})
 s.args.minSlope=2
 const r=route(s)
 near(r.slopePct,3);near(r.invert[0],-.48);near(r.invert[1],-.78)
 const pipe=r.ids.map(i=>get(s.d,i)).filter(e=>e.k==='pipe')
 near(portLevel(s.d,pipe[0],1),portLevel(s.d,pipe[1]))
})
test('saneamiento sin pendiente',()=>reject(field({system:'Saneamiento'}),/gravedad/))
test('pendiente insuficiente',()=>{
 const s=field({system:'Saneamiento',drop:.05});s.args.minSlope=1;reject(s,/pendiente mínima/)
})
test('sistemas diferentes',()=>{const s=field();s.finish.system='Agua caliente';reject(s,/sistema/)})
test('cota incompatible',()=>reject(field({drop:.3}),/montante/))
test('reducción',()=>{const s=field({w2:.16});const r=route(s);assert.deepEqual(get(s.d,r.ids.at(-1)).reduction,[.1,.16])})
test('transición',()=>{
 const s=field({type:'fitduct',w:.35,w2:.45,system:'Aire de retorno'})
 const r=route(s)
 assert.deepEqual(get(s.d,r.ids.at(-1)).transition,[[.35,.35],[.45,.45]])
})
test('puertos reales',()=>{
 const s=field()
 s.d.items=[]
 for(let i=0;i<2;i++){
  const f=familyDefinition({k:'compound',type:'Depósito '+i,parts:[['W','D','H','0','0','0','Acero']],params:{W:'2',D:'1',H:'1'},connectors:[{domain:'Fontanería',system:'Agua fría',expressions:{x:i?'refLeft':'refRight',y:'H/2',z:0,flow:'2',diameter:i?'.1':'.08'}}]})
  const e=add(s.d,{...f,l:0,a:[i*11,0],off:1.7})
  s.args[i?'endId':'startId']=e.id
 }
 add(s.d,make('column',0,{a:[5.5,0]}))
 const r=route(s)
 assert.equal(r.path[0][0],1);assert.equal(r.path.at(-1)[0],10)
 assert.equal(r.elbows,4);assert(r.path[1][0]>1);assert.equal(r.transitions,1)
})
test('predimensionamiento sin cambiar cota',()=>{
 const s=field({type:'air',system:'Aire de retorno',w:.6})
 s.start.k='machine';s.finish.load=240
 const r=route(s)
 const snap=JSON.stringify(s.d)
 const calc=sizeConnected(s.d,r.ids[0],4)
 assert.equal(calc.sizeMm,250);near(calc.velocity,3.84)
 assert.equal(JSON.stringify(s.d),snap)
 const resize=sizeConnected(s.d,r.ids[0],4,true)
 assert(resize.applied)
 near(portLevel(s.d,get(s.d,r.ids[0])),2.45)
 assert.equal(connections(s.d).unconnected.length,0)
})
assert.equal(routeRequest('Conecta los dos puertos MEP con holgura de 65 mm').args.clearance,.065)
const lab=field({type:'machine',w:.4,w2:.28,system:'Aire de impulsión',end:[8.6,1.5]})
lab.start.type='UT-01 · Impulsión';lab.start.w=1.1;lab.start.h=.7;lab.start.off=2.1
lab.finish.type='DF-01 · Difusor';lab.finish.k='air';lab.finish.w=.72;lab.finish.load=290
add(lab.d,make('floor',0,{a:[-1,-3],b:[10,4]}))
add(lab.d,make('wall',0,{a:[3.7,-2.5],b:[3.7,2.2],h:3}))
add(lab.d,make('column',0,{a:[6.5,2.52],h:3,w:.5}))
const fixture=structuredClone(validate(lab.d)),S={ids:[lab.start.id,lab.finish.id],level:0,view:'three'}
const ctx={D:lab.d,S,choose:ids=>S.ids=ids,transact:fn=>{fn();validate(lab.d);return true}}
const prompt='Conecta los dos puertos MEP con holgura de 90 mm'
const res=await runAgentLoop({prompt,ctx,config:{provider:'auto'}})
assert(res.ok,res.reply)
assert.equal(connections(lab.d).unconnected.length,0)
console.log(scenarios.length,'casos + orden del agente',res.reply)
await fs.writeFile('output/mep-lab.gbi',JSON.stringify(fixture))
await fs.writeFile('output/mep-routed.gbi',JSON.stringify(lab.d))
await fs.writeFile('output/mep-route-proof.json',JSON.stringify({scenarios,result:res.trace[0].result},null,2))
if(process.argv.includes('--core'))process.exit(0)
const {page:p,browser,errors}=await launch()
try{
 p.setDefaultTimeout(7500)
 const picker=p.waitForEvent('filechooser')
 await p.keyboard.press('Control+o')
 await (await picker).setFiles('output/mep-lab.gbi')
 await p.waitForFunction(()=>document.body.innerText.includes('Prueba · Aire'))
 await p.click('#infocenter [data-c=assistant]')
 const order='Conecta los conectores MEP #1001 y #1002 con holgura de 90 mm'
 await p.fill('#aiInput',order)
 await p.press('#aiInput','Enter')
 await p.waitForFunction(()=>document.querySelector('#aiChat .aiBubble:last-child')?.textContent.includes('sin extremos libres'))
 await p.keyboard.press('Escape')
 await p.waitForTimeout(500)
 await p.screenshot({path:'output/mep-coordination.png'})
 await p.fill('#aiInput','Revisa las conexiones MEP')
 await p.press('#aiInput','Enter')
 await p.waitForFunction(()=>document.querySelector('#aiChat .aiBubble:last-child')?.textContent.includes('0 interferencias'))
 assert.deepEqual(errors,[])
 console.log('Validación visual y auditoría en el editor sin errores.')
}catch(e){
 await p.screenshot({path:'output/mep-error.png'})
 throw e
}finally{await browser.close()}

