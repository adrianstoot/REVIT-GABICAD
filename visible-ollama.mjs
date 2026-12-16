import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const root='http://127.0.0.1:48727/'
const browser=await chromium.launch({channel:'msedge',headless:false,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1600,970']})
const out='output/playwright/'
let failed=0
try{
 for(const suite of process.argv.slice(2)){
  const p=await browser.newPage({viewport:{width:1540,height:875}})
  let n=0,replies=0,live=0,scope=0,last=0,errors=[]
  p.on('pageerror',err=>{errors.push(err.message);console.log('Error',err.message)})
  p.on('request',req=>{if(req.url()===root+'api/ai/chat'){const q=req.postDataJSON();if(q.provider==='ollama'&&!q.endpoint){live++;if(q.session)scope++}}})
  p.on('response',async res=>{if(res.url()===root+'api/ai/chat'){try{if((await res.json()).rawProvider==='ollama')replies++}catch{}}})
  await p.goto(root+'?agent='+suite)
  await p.waitForSelector('#gabiBenchHud',{timeout:15000})
  const start=Date.now()
  while(Date.now()-start<1300000){
   const state=await p.evaluate(()=>({n:document.querySelectorAll('#bhLog .bhRow').length,finished:!!window.__gabiBench100Report,latest:document.querySelector('#bhLog .bhRow')?.textContent}))
   if(state.n>n){
    n=state.n
    if(suite==='session'||n%10===0)console.log(suite,n,live,replies,state.latest?.slice(0,130))
    if((suite==='session'&&[2,5,9,11,12,15,18,20].includes(n))||n===50)await p.screenshot({path:out+suite+'-'+n+'.png'})
    last=Date.now()
   }
   if(state.finished)break
   if(Date.now()-(last||start)>145000)break
   await p.waitForTimeout(300)
  }
  await p.screenshot({path:out+suite+'-final.png'})
  const result=await p.evaluate(()=>window.__gabiBench100Report)
  assert.ok(result,'Sin informe')
  const ms=result.results.reduce((n,r)=>n+r.ms,0)/result.total
  console.log(suite,{model:result.model,passed:result.passed,total:result.total,ms,live,replies,scope,errors})
  fs.writeFileSync('output/live-'+suite+'.json',JSON.stringify({result,ms,live,replies,scope,errors},null,2))
  for(const row of result.results.filter(r=>!r.passed))console.log('FALLO',row.index,row.prompt,row.reply,row.selected)
  if(result.total!==(suite==='session'?20:100)||result.failed||errors.length||replies<result.total||scope!==live||result.provider!=='ollama')failed++
  await p.close()
 }
}finally{await browser.close()}
if(failed)process.exitCode=1
