import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const root=process.env.GABI_URL||'http://127.0.0.1:48727/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const p=await browser.newPage({viewport:{width:1540,height:890}})
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
try{
 await p.goto(root+'?agent=1')
 await p.waitForSelector('#aiInput')
 if(!await p.isVisible('#aiReindex'))await p.click('#aiCfgBtn')
 const wait=p.waitForResponse(r=>r.url().endsWith('/api/bim')&&r.request().postDataJSON().action==='reindex',{timeout:190000})
 await p.click('#aiReindex')
 const {index,error}=await (await wait).json()
 assert.ok(index?.count>100,error)
 for(const scope of ['IFC4.3','IDS','CYPE','CTE','código','manual'])assert.ok(index.sources[scope]>0,scope)
 console.log(index.count)
 await p.waitForFunction(()=>document.querySelector('#aiIndexStatus').textContent.includes('fragmentos'))
 await p.screenshot({path:'output/hybrid-index.png'})
 await p.click('#aiCfgBtn')
 const checks=[]
 for(const [query,scope,term] of [['IfcMapConversion','IFC4.3','IfcMapConversion'],['DB-HS salubridad','CTE',''],['IDS applicability','IDS',''],['set_wall_profile_occt','código',''],['CYPE EHA010','CYPE','']]){
  const t=Date.now()
  const res=await p.request.post(root+'api/bim',{data:{op:'rag',query,limit:8}})
  const {matches}=await res.json()
  console.log(query,Date.now()-t,matches?.map(c=>c.topic).slice(0,3))
  assert.ok(matches.some(m=>m.scope===scope&&(!term||m.page===term)))
  assert.ok(matches.some(m=>m.rank?.bm25)&&matches.some(m=>m.rank?.cosine))
  checks.push({query,ms:Date.now()-t,results:matches.map(({topic,rank})=>({topic,rank}))})
 }
 await p.fill('#aiInput','Consulta el diccionario IFC sobre IfcMapConversion')
 await p.press('#aiInput','Enter')
 await p.waitForFunction(()=>document.querySelector('#aiChat .aiBubble:last-child')?.textContent.includes('ifc4x3_entities.json'),null,{timeout:14500})
 await p.screenshot({path:'output/hybrid-query.png'})
 assert.deepEqual(errors,[])
 fs.writeFileSync('output/hybrid-report.json',JSON.stringify({index,checks,errors},null,2))
}finally{await browser.close()}
