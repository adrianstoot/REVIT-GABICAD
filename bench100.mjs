import fs from 'node:fs'
import assert from 'node:assert/strict'
import {demo,kinds,blank,add,make,len,validate} from './src/model.js'
import {BIM_TOOLS,executeBIMTool,runAgentLoop} from './src/ai-agent.js'
import {DELIVERY_TOOLS,fixIDS,idIFC,inventory} from './src/delivery.js'
import {connections,portLevel} from './src/services.js'
import {barDefaults} from './src/reinforcement.js'
import {checkSlopedPipeManning} from './src/engineering-real.js'
const results=[]
function fixture(d){
 validate(d)
 const ctx={D:d,S:{ids:[],level:0,view:'p0'},choose:ids=>ctx.S.ids=ids,refresh(){},toast(){},switchView(){},audit:()=>[{id:1,key:'Requisito'}],saveBlob:(b,n)=>ctx.file={b,n},
 transact(cb){const old=structuredClone(d);try{cb();validate(d);return true}catch(e){ctx.error=e.message;Object.assign(d,old);return false}}}
 ctx.call=(k,args)=>executeBIMTool(k,args,ctx)
 return ctx
}
const base=demo()
async function test(name,fn){
 try{await fn();results.push({name,passed:true})}
 catch(e){results.push({name,passed:false,reason:e.message.slice(0,200)});console.error(name,e.message.slice(0,150))}
}
for(const prompt of ['¿Cómo se hace una EDAR nueva?','Lista las escaleras','¿Hay una presa de arco?','¿Qué es una nave industrial?','Dime si hay columnas','Explica un muro cortina','¿Qué altura tiene el tejado?','¿Cómo se añade una escalera de caracol?','¿Cuántas puertas hay?','Cuántas ventanas tengo','Sin cambiar nada describe la cubierta a dos aguas','No crees una estación depuradora','Cómo dibujo un muro de 500 cm','Qué es un muro de 10 m','Busca manual de presas','¿Qué es un diagrid?','No modifiques la fachada sur','Muestra los muros cortina','Enumera los pilares','Cómo exporto IFC 4.3']){
 await test('Consulta · '+prompt,async()=>{
  const ctx=fixture(structuredClone(base)),before=JSON.stringify(ctx.D)
  const r=await runAgentLoop({prompt,ctx})
  assert.equal(JSON.stringify(ctx.D)===before,true)
  assert.ok(r.reply.length&&r.trace.every(x=>['get_project_summary','search_gabi_manual','query_elements'].includes(x.name)))
 })
}
for(const k of 'wall glass column beam floor roof stairs rail sofa table duct pipe tray cable conduit light machine air sprinkler panel'.split(' ')){
 await test('Crear · '+k,async()=>{
  const ctx=fixture(blank()),spec={k,a:[.5,.4],l:1,mark:'Prueba'}
  if(['rect','line'].includes(kinds[k][2]))spec.b=[5,4]
  const r=await ctx.call('create_elements',{elements:[spec]})
  assert.ok(r.ok,ctx.error||r.error);const e=ctx.D.items[0]
  assert.equal(r.createdIds[0],e.id);assert.equal(e.k,k);assert.equal(e.l,1);assert.deepEqual(e.a,spec.a);assert.equal(e.mark,'Prueba')
  if(spec.b)assert.deepEqual(e.b,spec.b)
 })
}
for(const k of 'wall glass window door column floor roof stairs rail sofa table duct pipe tray cable light machine air sprinkler fitting'.split(' ')){
 await test('Consultar · '+k,async()=>{
  const r=await fixture(structuredClone(base)).call('query_elements',{category:k,limit:75})
  const ids=base.items.filter(e=>e.k===k).map(e=>e.id)
  assert.ok(ids.length);assert.equal(r.totalMatched,ids.length);assert.deepEqual(r.elements.map(e=>e.id),ids.slice(0,75))
 })
}
const checks={
 list_levels:r=>r.rows[1].y===3.3,list_sheets:(r,c)=>r.count===Object.values(c.D.views).filter(v=>v.layout).length,
 list_project_parameters:r=>r.result.definitions.length===1,list_families:r=>r.rows[0].type==='Mi familia',
 list_classifications:r=>r.rows.some(x=>x.classification?.OmniClass==='23'),list_ifc_links:r=>r.rows.some(x=>x.schema==='IFC4'),
 list_issues:r=>r.rows[0].title==='Entrega',list_materials:r=>r.rows.some(x=>x.count>0),
 report_cost:r=>r.rows.some(x=>x.cost>0),report_mep_networks:r=>r.rows.some(x=>x.count>1),
 find_open_ports:r=>r.rows.some(x=>x.p.length===2),audit_duplicate_marks:r=>r.rows.some(x=>x[1].length>=2),
 audit_duplicate_guids:r=>r.count===1,audit_host_links:r=>r.rows.length===0,
 get_project_coordinates:r=>r.result.epsg===25830,get_delivery_metadata:r=>r.result.parameters[0].value==='RF60'&&r.result.guid.length===22,
 get_hosted_elements:r=>r.count>=1,get_electrical_panel:r=>r.result.totalConnectedW===3000&&r.result.neutralA===0,
 report_rebar:r=>r.result.mass>0&&r.result.count>=1,report_pipe_slope:r=>r.result.dropM===.2,
 report_ids:r=>r.rows[0].key==='Requisito',export_bc3:(r,c)=>c.file.n.endsWith('.bc3')&&Buffer.from(c.file.b).toString('latin1').includes('~M|')
}
for(const {name} of DELIVERY_TOOLS)await test('Herramienta · '+name,async()=>{
 const ctx=fixture(structuredClone(base)),d=ctx.D
 const w=d.items.find(e=>e.k==='wall'&&d.items.some(i=>i.host===e.id))
 d.parameters=[{id:'P',categories:['wall'],name:'Resistencia'}];w.values={P:'RF60'}
 d.coords={epsg:25830};w.classification={OmniClass:'23'}
 d.families=[{k:'wall',type:'Mi familia'}];d.links=[{name:'B',schema:'IFC4',ids:[]}]
 d.issues=[{title:'Entrega'}]
 const panel=add(d,make('panel',0,{a:[10,5]}))
 d.circuits=[{id:1,ids:[],panel:panel.id,poles:3,load:3000}]
 const pipe=add(d,make('pipe',0,{a:[0,0],b:[10,0],slopePct:2}))
 const bar=add(d,make('wall',0,{mat:'Hormigón',a:[12,1],b:[19,1],bars:{...barDefaults}}))
 d.prices={[inventory(d)[0].key]:10}
 w.mark=bar.mark='X';bar.globalId=idIFC(d,w)
 const el=({get_electrical_panel:panel,report_rebar:bar,report_pipe_slope:pipe})[name]||w
 const r=await ctx.call(name,{id:el.id});assert.ok(r.ok,r.error)
 assert.ok(checks[name](r,ctx),JSON.stringify(r).slice(0,160))
})
for(const [action,args] of [
 ['delete_elements',{ids:[-1]}],['delete_elements',{ids:[1001]}],['modify_elements',{updates:[{id:1001,h:2}]}],
 ['create_elements',{elements:[{k:'ghost',a:[1,1]}]}],['create_elements',{elements:[{k:'wall',a:[1,1],b:[1,1]}]}],
 ['create_elements',{elements:[{k:'door',a:[0,0]}]}],['modify_elements',{updates:[{id:1002,h:-1}]}],
 ['modify_elements',{updates:[{id:1002,mark:'bad'},{id:1001,off:1}]}],
 ['get_delivery_metadata',{id:-1}],['delete_elements',{ids:Array.from({length:11},(_,i)=>1002+i)}]
])await test('Rechazo · '+action+' '+JSON.stringify(args),async()=>{
 const ctx=fixture(blank())
 for(let i=0;i<12;i++)add(ctx.D,make('wall',0,{a:[0,i],b:[6,i],pin:i===0}))
 const before=JSON.stringify(ctx.D),r=await ctx.call(action,args)
 assert.equal(r.ok,false);assert.equal(JSON.stringify(ctx.D),before)
})
for(const [text,expected] of [['1230 mm',1.23],['356 cm',3.56],['5,25 metros',5.25],['3.5 m',3.5]])await test('Longitud · '+text,async()=>{
 const ctx=fixture(structuredClone(base)),count=ctx.D.items.length
 await runAgentLoop({prompt:'Crea un muro de '+text,ctx})
 assert.equal(ctx.D.items.length,count+1);assert.equal(len(ctx.D.items.at(-1)),expected)
})
await test('Bateas consecutivas',()=>{
 const d=blank(),a=add(d,make('pipe',0,{a:[0,0],b:[10,0],off:1,slopePct:2})),b=add(d,make('pipe',0,{a:[10,0],b:[20,0],off:.8,slopePct:2}))
 assert.ok(Math.abs(portLevel(d,a,1)-portLevel(d,b))<1e-8);assert.equal(connections(d).nets.length,1)
 b.off=1;assert.equal(connections(d).nets.length,2)
})
await test('Radio hidráulico al 50 %',()=>assert.ok(Math.abs(checkSlopedPipeManning({a:[0,0],b:[3,0],w:.2,slopePct:2,fillPct:50}).hydraulicRadius-.05)<1e-9))
await test('Medición con hueco',()=>{
 const d=blank(),w=add(d,make('wall',0,{a:[0,0],b:[5,0],h:3}))
 add(d,make('door',0,{a:[2,0],host:w.id,t:2,w:1,h:2}))
 assert.equal(inventory(d).find(r=>r.unit==='m2').qty,13)
})
await test('Conflicto de valores IDS',()=>{
 const ctx=fixture(blank()),w=add(ctx.D,make('wall',0,{a:[0,0],b:[2,0]}))
 const issues=['A','B'].map(expected=>({id:w.id,editable:true,pset:'Pset_A',key:'Valor',guid:idIFC(ctx.D,w),expected}))
 assert.equal(ctx.transact(()=>fixIDS(ctx.D,issues)),false);assert.equal(ctx.D.items[0].ifcOverrides,undefined)
})
const passed=results.filter(t=>t.passed).length
fs.writeFileSync('metadata/bench100.json',JSON.stringify({engine:'Agente determinista y ejecutor de herramientas, sin inferencia LLM',tools:BIM_TOOLS.length,total:results.length,passed,results},null,2))
console.log('GABI-Bench',passed,'/',results.length)
assert.equal(results.length,100);assert.equal(passed,100)
