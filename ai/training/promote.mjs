// Promotion never accepts prefilled scores. It runs the suites in fresh browser contexts.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {live,sizes,identity,signature} from './live-runner.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const sha=async p=>{const h=createHash('sha256');for await(const chunk of fs.createReadStream(p))h.update(chunk);return h.digest('hex')}
const target='gabi-architect:v2'
export function approval(reports,candidate,staticChecks){
 const reasons=[]
 if(!/^gabi-lab:[a-f0-9]{16}$/.test(candidate.tag)||!/^[a-f0-9]{64}$/.test(candidate.digest)||!/^[a-f0-9]{64}$/.test(candidate.build))reasons.push('Candidato sin identificar')
 if(staticChecks.bench100!==100||staticChecks.phase11!==true||staticChecks.occt!==true)reasons.push('Pruebas deterministas incompletas')
 let duration=0,n=0
 const scores={}
 for(const [suite,size] of Object.entries(sizes)){
  const r=reports[suite]
  if(!r||r.suite!==suite||r.build!==candidate.build||r.offline||r.digest!==candidate.digest||r.provider!=='ollama'||r.model!==candidate.tag||!/^NVIDIA GeForce RTX 2070$/i.test(r.gpu)||r.errors?.length!==0||r.total!==size||r.results?.length!==size){reasons.push(suite+' · informe incompleto o de otra versión');continue}
  if(!r.requests?.length||r.requests.some(x=>x.model!==candidate.tag||x.ok&&(x.actualModel!==candidate.tag||x.provider!=='ollama'||!(x.duration>0)))||r.requests.filter(x=>x.ok&&x.tokens>0).length<Math.ceil(.65*size))reasons.push(suite+' · evidencia de inferencia insuficiente')
  let passed=0,ms=0
  for(const [i,row] of r.results.entries()){
   if(row.index!==i+1||!row.prompt||typeof row.passed!=='boolean'||!Number.isFinite(row.ms)||row.ms<0){reasons.push(suite+' · turno inválido');break}
   ms+=row.ms
   if(row.passed)passed++
  }
  duration+=ms;n+=size
  scores[suite]={passed,total:size,meanMs:ms/size}
  if(r.passed!==passed||r.failed!==size-passed||passed/size<.98)reasons.push(suite+' · precisión insuficiente')
  if(ms/size>=2500)reasons.push(suite+' · latencia fuera de objetivo')
 }
 if(!n||duration/n>=2500)reasons.push('Latencia media fuera de objetivo')
 return {allowed:!reasons.length,scores,meanMs:n?duration/n:null,reasons}
}
async function main(){
 process.chdir(root)
 const dir='local-models/training/candidate',info=json(dir+'/run.json')
 assert.equal(info.pilot,false)
 assert(info.train>=2500&&info.held_out>=300&&info.sft.steps>0&&info.dpo.steps>0)
 assert.equal(info.sha256,await sha('ai/training/verified-dataset.jsonl'))
 assert.equal(info.gguf_sha256,await sha(dir+'/gabi-Q4_K_M.gguf'))
 assert.equal(info.quantization,'Q4_K_M')
 const tag=info.candidate
 assert.equal(tag,'gabi-lab:'+info.gguf_sha256.slice(0,16))
 const digest=await identity(tag)
 const show=await (await fetch('http://127.0.0.1:11434/api/show',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:tag})})).json()
 assert.equal(show.details.quantization_level,'Q4_K_M')
 assert(show.modelfile.includes(info.gguf_sha256))
 assert(show.capabilities.includes('tools'),'El candidato no ofrece herramientas')
 const run=file=>execFileSync(process.execPath,[file],{encoding:'utf8',timeout:240000})
 run('build.cjs')
 const candidate={tag,digest,build:signature()}
 const reports={},checks={}
 run('bench100.mjs')
 const bench=json('metadata/bench100.json')
 assert(bench.results.length===100&&bench.results.every(r=>r.passed===true))
 checks.bench100=100
 checks.phase11=run('phase11-ai-agent-test.mjs').includes('100% PASSED (0 errors)')
 run('phase13-occt-test.mjs')
 const solids=json('output/occt-report.json')
 checks.occt=solids.length>=14&&solids.every(c=>c.pass===true)
 for(const suite of ['engineering','session','base100','pro100','office100']){
  if(suite==='office100'&&!show.capabilities.includes('vision'))continue
  const r=reports[suite]=await live(suite,tag)
  fs.writeFileSync(dir+'/report-'+suite+'.json',JSON.stringify(r,null,2))
  console.log(suite,r.passed,'/',r.total,r.mean,'ms')
 }
 const result=approval(reports,candidate,checks)
 fs.writeFileSync(dir+'/gate.json',JSON.stringify({candidate,checks,...result},null,2))
 console.log(result)
 if(!result.allowed){process.exitCode=2;return}
 if(!process.argv.includes('--promote'))return
 assert.equal(signature(),candidate.build)
 assert.equal(await identity(tag),digest)
 const models=(await (await fetch('http://127.0.0.1:11434/api/tags')).json()).models
 if(models.some(m=>m.name===target))throw Error('La etiqueta v2 ya existe. Se conserva la versión instalada.')
 // Copy exactly the tested manifest. Recreating it from a mutable Modelfile would invalidate its digest.
 execFileSync('ollama',['cp',tag,target])
 assert.equal(await identity(target),digest)
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main()
