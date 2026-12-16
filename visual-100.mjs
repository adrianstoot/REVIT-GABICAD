import {chromium} from 'playwright'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root='http://127.0.0.1:48727/',dir=process.argv.includes('--headless')?'output/vision100-prueba/':'output/vision100-final/'
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',headless:process.argv.includes('--headless'),args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1600,970']})
const p=await b.newPage({viewport:{width:1540,height:875}})
const errors=[],requests=[]
p.on('pageerror',err=>{errors.push(err.message);console.log('Error',err.message)})
let received=0
p.on('request',req=>{
 if(req.url()!==root+'api/ai/chat')return
 const q=req.postDataJSON(),m=q.messages?.[0],image=m?.images?.[0]
 if(!image||q.systemPrompt||m.images.length!==1||q.messages.length!==1||m.imageDataUrl||q.session||q.endpoint||q.provider!=='ollama'||q.plannedTool!=='read_dimensioned_drawing'||/\d/.test(m.text)||Object.keys(m).sort().join(',')!=='images,role,text')errors.push('Entrada no aislada en '+(requests.length+1))
 const data=Buffer.from(image?.split(',')[1]||'','base64')
 const repeated=m.text.startsWith('Revisa las anotaciones')
 const file='plano-'+String(requests.length+1).padStart(3,'0')+(image?.includes('image/jpeg')?'.jpg':'.png')
 const hash=createHash('sha256').update(data).digest('hex')
 if(repeated){
  if(hash!==requests.at(-1)?.hash)errors.push('Relectura con otra imagen')
  requests.at(-1).retries=(requests.at(-1).retries||0)+1
 }else{
  fs.writeFileSync(dir+file,data)
  requests.push({file,hash,prompt:m.text,fields:q.drawingSchema?.required})
 }
})
p.on('response',async r=>{if(r.url()===root+'api/ai/chat'&&(await r.json()).rawProvider==='ollama')received++})
try{
 await p.goto(root+'?agent=office100')
 await p.waitForSelector('#gabiBenchHud',{timeout:15000})
 let n=0,last=Date.now(),shot=0
 while(Date.now()-last<150000){
  const s=await p.evaluate(()=>({row:window.__gabiVisualResults?.at(-1),running:window.__gabiVisualCase?.n,done:!!window.__gabiBench100Report}))
  if(s.running&&s.running>shot){
   shot=s.running
   if(shot<=10||shot%10===0||shot===12||shot===13){
    const files=await p.evaluate(()=>window.__gabiVisualCase.files.map(f=>[f.name,Array.from(f.data)]))
    for(const [name,bytes] of files)fs.writeFileSync(dir+shot+'-'+name,Buffer.from(bytes))
    await p.screenshot({path:dir+'caso-'+shot+'.png'})
    fs.writeFileSync(dir+'caso-'+shot+'.gbi',await p.evaluate(()=>JSON.stringify(window.__gabiVisualCase.model)))
   }
  }
  if(s.row&&s.row.index>n){
   n=s.row.index;last=Date.now()
   console.log(n,s.row.passed?'OK':'FALLO',s.row.category,Math.round(s.row.ms),JSON.stringify(s.row.reading),s.row.reason||'')
   fs.writeFileSync(dir+'progreso.json',JSON.stringify(await p.evaluate(()=>window.__gabiVisualResults),null,2))
  }
  if(s.done)break
  await p.waitForTimeout(110)
 }
 const report=await p.evaluate(()=>window.__gabiBench100Report)
 assert.ok(report,'Sin informe final')
 const different=new Set(requests.map(r=>r.hash)).size
 fs.writeFileSync(dir+'resultado.json',JSON.stringify({report,requests,errors,received,different},null,2))
 console.log({total:report.total,passed:report.passed,received,different,errors})
 assert.equal(requests.length,100);assert.equal(received,100+requests.reduce((n,x)=>n+(x.retries||0),0));assert.equal(different,100);assert.deepEqual(errors,[])
 if(report.failed)process.exitCode=1
}finally{await b.close()}

