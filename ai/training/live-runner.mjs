import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {engineeringCases} from '../../src/ai-engineering-bench.js'
const root=new URL('../../',import.meta.url)
const hash=v=>createHash('sha256').update(v).digest('hex')
export const names={base100:'bench100',pro100:'benchpro100',session:'session',office100:'office100',engineering:'engineering'}
export const sizes={base100:100,pro100:100,session:20,office100:100,engineering:engineeringCases.length}
export function signature(){
 const h=createHash('sha256')
 for(const file of ['dist/index.html','dist/occt.js','dist/occt.wasm','server.cjs','engine.cjs','bim_worker.py','ai/hybrid.py','bench100.mjs','phase11-ai-agent-test.mjs','ai/training/live-runner.mjs'])h.update(fs.readFileSync(new URL(file,root)))
 return h.digest('hex')
}
export async function identity(tag){
 const m=(await (await fetch('http://127.0.0.1:11434/api/tags')).json()).models.find(x=>x.name===tag)
 if(!m)throw Error('Modelo local no disponible '+tag)
 return m.digest
}
export async function live(suite,model,offline=false){
 if(!Object.hasOwn(names,suite))throw Error('Suite desconocida')
 const gpu=execFileSync('nvidia-smi',['--query-gpu=name','--format=csv,noheader'],{encoding:'utf8'}).trim()
 const digest=offline?'local':await identity(model),build=signature()
 const base=process.env.GABI_URL||'http://127.0.0.1:48727/'
 if(!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(base))throw Error('Solo se admite el servidor local de GABI')
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const p=await browser.newPage({viewport:{width:1540,height:910}})
 const requests=[],errors=[],pending=[]
 try{
  await p.addInitScript(c=>{localStorage.gabiAIConfig=JSON.stringify(c)},{provider:offline?'auto':'ollama',model,manualAuto:true,think:false})
  const file=await p.request.get(base)
  if(hash(await file.body())!==hash(fs.readFileSync(new URL('dist/index.html',root))))throw Error('La compilación del servidor no coincide con dist.')
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{
   if(!r.url().endsWith('/api/ai/chat'))return
   const payload=r.request().postDataJSON(),i=requests.length
   const record=requests[i]={model:payload.model,tool:payload.plannedTool,question:hash(payload.messages.findLast(m=>m.role==='user')?.text||'')}
   pending.push(r.json().then(res=>Object.assign(record,{ok:res.ok,provider:res.rawProvider,actualModel:res.actualModel,tokens:res.evalCount,duration:res.duration,calls:res.toolCalls?.map(({name,args})=>({name,args}))})).catch(()=>record.ok=false))
  })
  // QA sessions must not replace the human operator's training records.
  await p.route('**/api/ai/bench-report',route=>route.abort())
  await p.goto(base+'?agent='+names[suite])
  await p.waitForFunction(()=>window.__gabiBench100Report,null,{timeout:60*60*1000})
  const report=await p.evaluate(()=>window.__gabiBench100Report)
  await Promise.all(pending)
  await p.screenshot({path:fileURLToPath(new URL('output/qa-'+suite+'.png',root))})
  if(build!==signature()||!offline&&digest!==await identity(model))throw Error('La compilación o el modelo han cambiado en mitad de la suite.')
  const mean=report.results.reduce((x,r)=>x+r.ms,0)/report.results.length
  return {...report,requests,gpu,build,digest,errors,mean,offline}
 }finally{await browser.close()}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const suite=process.argv[2]||'engineering',model=process.env.GABI_MODEL||'gabi-architect:4b'
 const r=await live(suite,model,process.argv.includes('--offline'))
 console.log(suite,r.passed,'/',r.total,'media',r.mean,'ms',r.errors)
 console.log(r.results.filter(x=>!x.passed).map(x=>[x.index,x.prompt,x.reply]))
 fs.writeFileSync(new URL('output/qa-'+suite+(r.offline?'-offline':'')+'.json',root),JSON.stringify(r,null,2))
 if(r.errors.length||r.passed<r.total)process.exitCode=1
}
