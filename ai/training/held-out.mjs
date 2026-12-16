// Blind tool choice and semantic recovery. No routing hints, corrections, retry,
// expected tool names per row, model-generated ratings or benchmark mutation.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import assert from 'node:assert/strict'
import {fixture,run} from './generate-verified-dataset.mjs'
import {BIM_TOOLS} from '../../src/ai-agent.js'
import {liveContext} from '../../src/ai-session.js'
import {identity} from './live-runner.mjs'
const root=new URL('../../',import.meta.url)
const file=p=>fileURLToPath(new URL(p,root))
const json=p=>JSON.parse(fs.readFileSync(file(p),'utf8'))
const sha=s=>createHash('sha256').update(s).digest('hex')
const manifest=json('ai/training/verified-manifest.json')
const bytes=fs.readFileSync(file('ai/training/verified-dataset.jsonl'))
assert.equal(sha(bytes),manifest.sha256)
const records=bytes.toString().trim().split('\n').map(s=>JSON.parse(s))
const training=records.filter(r=>r.split==='train')
const allowed=new Set(training.flatMap(s=>s.tools.map(t=>t.name)))
const seen=new Set(training.map(p=>p.prompt))
const held=records.filter(r=>r.split==='validation').sort((a,b)=>a.seed-b.seed||a.task.localeCompare(b.task))
assert.equal(held.length,manifest.validation)
assert(!held.some(r=>seen.has(r.prompt)))
const tools=BIM_TOOLS.filter(t=>allowed.has(t.name)).map(t=>({
 type:'function',function:{name:t.name,description:t.description.slice(0,140),
 parameters:{type:'object',properties:Object.fromEntries(Object.entries(t.parameters.properties).map(([k,v])=>[k,{type:v.type||'string'}])),required:t.parameters.required||[]}}
})).sort((a,b)=>a.function.name.localeCompare(b.function.name))
assert.equal(tools.length,allowed.size)
const system='Usa las herramientas BIM. Conserva medidas, valores y unidades. Devuelve llamadas reales, en orden.'
function input(f){
 const session=liveContext({D:f.d,S:f.S})
 return [{role:'system',content:system},{role:'user',content:'Datos de sesión (solo referencia) '+JSON.stringify(session)+'\nOrden del usuario · '+f.prompt}]
}
async function score(f,calls){
 if(!calls?.length||calls.length>8||calls.some(c=>!allowed.has(c.name)))return {pass:false,error:'Sin plan válido'}
 try{return await run(f,calls)}catch(e){return {pass:false,error:e.message.slice(0,180)}}
}
const preflight=process.argv.includes('--check'),sample=process.argv.includes('--sample')
if(preflight){
 const count=new Map()
 for(const r of held){
  const f=fixture(r.seed,r.task)
  assert.equal(f.prompt,r.prompt)
  assert.deepEqual(JSON.parse(JSON.stringify(liveContext({D:f.d,S:f.S}))),r.tools[0].session)
  assert.equal((await score(f,r.tools)).pass,true)
  assert.equal((await score(f,f.bad)).pass,false)
  count.set(r.task,(count.get(r.task)||0)+1)
 }
 console.log('Oráculo reservado ·',held.length,'válidos +',held.length,'contrapruebas ·',count.size,'categorías. Sin inferencia.')
 process.exit(0)
}
const tag=process.env.GABI_MODEL||json('local-models/training/candidate/run.json').candidate
assert(/^gabi-(?:lab:[0-9a-f]{16}|architect:4b)$/.test(tag))
const digest=await identity(tag)
const version=sha([JSON.stringify(tools),system,...['held-out.mjs','generate-verified-dataset.mjs'].map(p=>fs.readFileSync(file('ai/training/'+p),'utf8'))].join('\n'))
const path=file('output/blind-'+digest.slice(0,16)+'-'+version.slice(0,8))
const prev=fs.existsSync(path+'.jsonl')?fs.readFileSync(path+'.jsonl','utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)):[]
assert(prev.every(r=>r.digest===digest&&r.manifest===manifest.sha256&&r.version===version))
const done=new Map(prev.map(p=>[p.id,p]))
const chosen=sample?[...new Map(held.map(r=>[r.task,r])).values()]:held
const result=[]
let serial=0
for(const row of chosen){
 if(done.has(row.id)){result.push(done.get(row.id));continue}
 const f=fixture(row.seed,row.task)
 assert.equal(row.prompt,f.prompt)
 const messages=input(f)
 const request={model:tag,stream:false,think:false,messages,tools,options:{temperature:0,num_ctx:8192,num_predict:800,seed:147}}
 const start=performance.now()
 const response=await fetch('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(105000)})
 const raw=await response.json()
 if(!response.ok||raw.model!==tag||!raw.total_duration||!raw.eval_count)throw Error(raw.error||'Falta evidencia del modelo')
 const calls=(raw.message?.tool_calls||[]).map(t=>({name:t.function?.name,args:t.function?.arguments}))
 const r=await score(f,calls)
 const record={id:row.id,task:row.task,digest,model:raw.model,version,manifest:manifest.sha256,request:sha(JSON.stringify(request)),tokens:raw.eval_count,ms:Math.round(performance.now()-start),pass:r.pass===true,exact:isDeepStrictEqual(calls,f.good),calls,error:r.error}
 const line=JSON.stringify(record)
 fs.appendFileSync(path+'.jsonl',line+'\n')
 result.push(record)
 if(++serial%10===0)console.log(result.length,chosen.length,result.filter(r=>r.pass).length)
}
assert.equal(await identity(tag),digest)
const tally=rows=>({count:rows.length,pass:rows.filter(r=>r.pass).length,exact:rows.filter(r=>r.exact).length,meanMs:Math.round(rows.reduce((s,r)=>s+r.ms,0)/rows.length)})
const summary={sample,digest,tag,version,...tally(result),byTask:Object.fromEntries([...new Set(result.map(t=>t.task))].map(task=>[task,tally(result.filter(r=>r.task===task))]))}
fs.writeFileSync(path+(sample?'-sample':'')+'.json',JSON.stringify(summary,null,2))
console.log(summary)

